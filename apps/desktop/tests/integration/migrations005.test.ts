import { seedPermissions, type RoleCode } from "@shopos/core";
import { openDatabase } from "../../src/main/db/connection";
import { migrationsFolderUpTo } from "../helpers/migrationsUpTo";
import { createTestDb, MIGRATIONS } from "../helpers/testDb";
import { createDatabaseFileAtMigration0004WithOneBill } from "../helpers/upgradeFixture";

it("keeps posted bills and stock intact when upgrading through 0027", () => {
  const path = createDatabaseFileAtMigration0004WithOneBill();
  const before = openDatabase(path, { migrationsFolder: migrationsFolderUpTo(27) }).sqlite;
  const bills = before
    .prepare(
      `select *, null as user_id, null as party_id, 1 as version_no, null as previous_version_id,
              null as edit_reason, (select id from price_tier where code = 'retail' limit 1) as price_tier_id,
              '27' as place_of_supply_state, null as quotation_id, null as cancel_approval_id, null as hlc from bill`,
    )
    .all();
  const movements = before
    .prepare("select *,null as user_id from stock_movement order by id")
    .all();
  before.close();
  const { sqlite } = openDatabase(path, { migrationsFolder: MIGRATIONS });
  expect(sqlite.prepare("select * from bill").all()).toEqual(bills);
  expect(sqlite.prepare("select * from stock_movement order by id").all()).toEqual(movements);
  expect(sqlite.prepare("select id from device").get()).toEqual(
    sqlite.prepare("select device_id as id from shop_profile").get(),
  );
  expect(sqlite.prepare("select count(*) from role_permission").pluck().get()).toBe(100);
  expect(() =>
    sqlite.exec("update bill set status='cancelled',cancel_reason='wrong',user_id='changed'"),
  ).toThrow(/only be cancelled/);
  expect(sqlite.pragma("foreign_key_check")).toEqual([]);
  sqlite.close();
});

it("seeds the five policies and defaults without creating a login", () => {
  const { sqlite } = createTestDb();
  const rows = sqlite
    .prepare(
      "select code,permission,mode,threshold_paise from role_permission join app_role on role_id=app_role.id",
    )
    .all();
  const roles: RoleCode[] = ["owner", "manager", "counter", "godown", "accountant"];
  const expected = roles.flatMap((code) =>
    Array.from(seedPermissions(code, 0), ([permission, rule]) => ({
      code,
      permission,
      mode: rule.mode,
      threshold_paise: rule.thresholdPaise ?? null,
    })),
  );
  expect(rows).toHaveLength(expected.length);
  expect(rows).toEqual(expect.arrayContaining(expected));
  expect(sqlite.prepare("select * from app_user").all()).toEqual([]);
  expect(sqlite.prepare("select * from shop_profile").get()).toMatchObject({
    idle_lock_minutes: 5,
    cash_variance_alert_paise: 20000,
  });
  sqlite.close();
});

function setup() {
  const { sqlite } = createTestDb();
  sqlite.exec(`insert into app_user(id,business_id,shop_id,created_at,updated_at,name,role_id,pin_hash)
select code,business_id,shop_id,0,0,label,id,'fixture' from app_role;
insert into cash_session(id,business_id,shop_id,created_at,updated_at,counter_code,business_date,session_no,opening_float_paise,opened_by,opened_at)
values('first','biz','shop',0,0,'C1','2026-12-29',1,0,'owner',0);`);
  return sqlite;
}
it("allows separate counters and shops but blocks overlapping shifts across dates until closed", () => {
  const sqlite = setup();
  const open = sqlite.prepare(
    "insert into cash_session(id,business_id,shop_id,created_at,updated_at,counter_code,business_date,session_no,opening_float_paise,opened_by,opened_at) values(?,'biz',?,0,0,?,?,?,0,'owner',0)",
  );
  open.run("other", "other", "C1", "2026-12-29", 1);
  open.run("next", "shop", "C2", "2026-12-29", 1);
  expect(() => open.run("overlap", "shop", "C1", "2026-12-30", 1)).toThrow(/UNIQUE/);
  sqlite.exec("update cash_session set status='counting' where id='first'");
  expect(() => open.run("overlap", "shop", "C1", "2026-12-30", 1)).toThrow(/UNIQUE/);
  const close =
    "update cash_session set status='closed',closed_by='owner',closed_at=1,expected_paise=0,counted_paise=1,variance_paise=1";
  expect(() => sqlite.exec(close + " where id='first'")).toThrow();
  sqlite.exec(close + ",variance_reason='extra' where id='first'");
  expect(() => sqlite.exec("update cash_session set status='open' where id='first'")).toThrow();
  open.run("second", "shop", "C1", "2026-12-29", 2);
  sqlite.close();
});
it("checks cash signs and notes and protects both append-only logs", () => {
  const sqlite = setup();
  const insert = sqlite.prepare(
    "insert into cash_entry(id,business_id,shop_id,created_at,updated_at,session_id,kind,amount_paise,user_id,occurred_at,note) values('entry','biz','shop',0,0,'first','cash_drop',?,'owner',1,?)",
  );
  expect(() => insert.run(10, "deposit")).toThrow();
  expect(() => insert.run(-10, " ")).toThrow();
  insert.run(-10, "deposit");
  sqlite.exec(`insert into audit_log(id,business_id,shop_id,created_at,updated_at,device_id,seq,action,user_id,device_time,prev_hash,row_hash)
select 'log',business_id,shop_id,0,0,id,1,'user.sign_in','owner',1,printf('%064d',0),printf('%064d',1) from device`);
  expect(() => sqlite.exec("delete from audit_log")).toThrow();
  expect(() => sqlite.exec("update audit_log set seq=2")).toThrow();
  expect(() => sqlite.exec("delete from cash_entry")).toThrow();
  expect(() => sqlite.exec("update cash_entry set amount_paise=-20")).toThrow();
  sqlite.close();
});
it("prevents self approval, subject substitution and reusing a consumed approval", () => {
  const sqlite = setup();
  sqlite.exec(`insert into approval_request(id,business_id,shop_id,created_at,updated_at,device_id,kind,subject_type,subject_id,subject_fingerprint,requested_by,requested_at,expires_at,detail_json)
select 'request',business_id,shop_id,0,0,id,'cancel','bill','bill1','hash','counter',0,120000,'{}' from device`);
  const approve =
    "update approval_request set status='approved',decided_at=5,decision_mode='pin',decided_by=";
  expect(() => sqlite.exec(approve + "'counter'")).toThrow();
  expect(() => sqlite.exec(approve + "'owner',subject_id='bill2'")).toThrow();
  sqlite.exec(approve + "'owner'");
  sqlite.exec(
    "update approval_request set status='consumed',consumed_at=10,consumed_by_type='bill',consumed_by_id='bill1'",
  );
  expect(() => sqlite.exec("update approval_request set status='approved'")).toThrow();
  sqlite.close();
});

it("retains existing item reports and the resolution trigger through migration 0028", () => {
  const path = createDatabaseFileAtMigration0004WithOneBill();
  const before = openDatabase(path, { migrationsFolder: migrationsFolderUpTo(28) }).sqlite;
  before.exec(`insert into exception_event(id,business_id,shop_id,created_at,updated_at,kind,subject_type,subject_ids)
 select 'issue',business_id,shop_id,1,1,'duplicate_suspect','item_variant','["item"]' from shop_profile`);
  const snapshot = before.prepare("select * from exception_event where id='issue'").get();
  before.close();
  const { sqlite } = openDatabase(path, { migrationsFolder: MIGRATIONS });
  expect(sqlite.prepare("select * from exception_event where id='issue'").get()).toEqual(snapshot);
  expect(() => sqlite.exec("update exception_event set detail='changed' where id='issue'")).toThrow(
    /open to resolved/,
  );
  sqlite.close();
});
it("allows cancellation only without close data", () => {
  const sqlite = setup();
  sqlite.exec("update cash_session set status='counting'");
  expect(() => sqlite.exec("update cash_session set status='open', counted_paise=0")).toThrow();
  sqlite.exec("update cash_session set status='open'");
  sqlite.close();
});
it("protects single-use recovery credentials", () => {
  const sqlite = setup();
  const issue = sqlite.prepare(
    "insert into owner_recovery(id,business_id,shop_id,created_at,updated_at,user_id,code_hash) values('r','biz','shop',0,0,'owner',?)",
  );
  expect(() => issue.run("")).toThrow();
  issue.run("hash");
  expect(() => sqlite.exec("update owner_recovery set code_hash='other'")).toThrow();
  sqlite.exec("update owner_recovery set used_at=1");
  expect(() => sqlite.exec("update owner_recovery set used_at=null")).toThrow();
  expect(() => sqlite.exec("delete from owner_recovery")).toThrow();
  sqlite.close();
});
