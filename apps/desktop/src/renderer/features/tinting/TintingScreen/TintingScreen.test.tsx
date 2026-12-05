import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ITintChargeRow, TintChargesSaveInput } from "@shopos/core";
import {
  installFakeShopos,
  type FakeCommandHandlers,
} from "../../../../../tests/helpers/fakeShopos";
import { renderWithTheme } from "../../../../../tests/helpers/renderWithTheme";
import { ToastProvider } from "../../../shared/components/Toast";
import { uiText } from "../../../shared/text/strings";
import { TintingScreen } from "./TintingScreen";

/** Spec 002 T066: the tint charge per pack size, and the shade library. */
function renderScreen(handlers: FakeCommandHandlers = {}) {
  const fake = installFakeShopos({
    "tint.charges.list": () => ({
      rules: [{ declaredQtyMilli: 4_000, declaredUom: "litre", chargePaise: 6_000 }],
    }),
    "tint.charges.save": (input) => ({ rules: input.rules }),
    "tint.shades.search": () => ({
      shades: [
        {
          id: "sky",
          shadeCode: "C-0001",
          shadeName: "Sky Blue",
          brandId: null,
          shadeCard: null,
          source: "custom",
          customerLabel: "Sharma",
          siteLabel: null,
        },
      ],
    }),
    ...handlers,
  });
  renderWithTheme(
    <ToastProvider>
      <TintingScreen />
    </ToastProvider>,
  );
  return fake;
}

describe("TintingScreen: tint charges (spec 002 T066)", () => {
  it("shows the 4 L charge, adds 10 L at ₹150 and saves both", async () => {
    const fake = renderScreen();
    const text = uiText.tinting.charges;

    expect(await screen.findByDisplayValue("60.00")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: text.addRow }));
    const sizes = screen.getAllByRole("textbox", { name: text.packSize });
    const charges = screen.getAllByRole("textbox", { name: text.charge });
    await userEvent.type(sizes[1]!, "10");
    await userEvent.type(charges[1]!, "150");
    await userEvent.click(screen.getByRole("button", { name: text.save }));

    const sent = fake.calls.find((call) => call.commandName === "tint.charges.save")!
      .input as TintChargesSaveInput;
    expect(sent.rules).toEqual([
      { declaredQtyMilli: 4_000, declaredUom: "litre", chargePaise: 6_000 },
      { declaredQtyMilli: 10_000, declaredUom: "litre", chargePaise: 15_000 },
    ]);
  });

  it("keeps an unsaved charge edit when the Shades tab is opened and closed", async () => {
    renderScreen();
    const charge = await screen.findByDisplayValue("60.00");

    await userEvent.clear(charge);
    await userEvent.type(charge, "75");
    await userEvent.click(
      screen.getByRole("tab", { name: new RegExp(`^${uiText.tinting.shadesTab}`) }),
    );
    await userEvent.click(
      screen.getByRole("tab", { name: new RegExp(`^${uiText.tinting.chargesTab}`) }),
    );

    expect(await screen.findByDisplayValue("75")).toBeTruthy();
  });

  it("does not save a row with no size", async () => {
    const fake = renderScreen();
    const text = uiText.tinting.charges;
    await screen.findByDisplayValue("60.00");

    await userEvent.click(screen.getByRole("button", { name: text.addRow }));
    await userEvent.click(screen.getByRole("button", { name: text.save }));

    expect(await screen.findByText(text.incomplete)).toBeTruthy();
    expect(fake.calls.some((call) => call.commandName === "tint.charges.save")).toBe(false);
  });
});

const saveCalls = (fake: ReturnType<typeof installFakeShopos>) =>
  fake.calls.filter((fakeCall) => fakeCall.commandName === "tint.charges.save");

describe("TintingScreen: each charge has its own unit (spec 002 FR-015, decision 1a)", () => {
  it("saves a 500 ml charge as ml and a new 20 kg row as kg", async () => {
    const fake = renderScreen({
      "tint.charges.list": () => ({
        rules: [{ declaredQtyMilli: 500_000, declaredUom: "ml", chargePaise: 2_000 }],
      }),
    });
    const text = uiText.tinting.charges;
    expect(await screen.findByDisplayValue("20.00")).toBeTruthy();

    await userEvent.click(screen.getByRole("button", { name: text.addRow }));
    const units = screen.getAllByRole("combobox", { name: text.unit });
    expect(units[0]!.textContent).toContain(text.unitLabels.ml);
    await userEvent.click(units[1]!);
    await userEvent.click(await screen.findByRole("option", { name: text.unitLabels.kg }));
    await userEvent.type(screen.getAllByRole("textbox", { name: text.packSize })[1]!, "20");
    await userEvent.type(screen.getAllByRole("textbox", { name: text.charge })[1]!, "100");
    await userEvent.click(screen.getByRole("button", { name: text.save }));

    expect((saveCalls(fake)[0]!.input as TintChargesSaveInput).rules).toEqual([
      { declaredQtyMilli: 500_000, declaredUom: "ml", chargePaise: 2_000 },
      { declaredQtyMilli: 20_000, declaredUom: "kg", chargePaise: 10_000 },
    ]);
  });
});

describe("TintingScreen: charges that did not load (spec 002 FR-015, T066)", () => {
  it("blocks Save when the charges could not be read, so the 4 L charge is not wiped", async () => {
    const fake = renderScreen({
      "tint.charges.list": () => {
        throw Object.assign(new Error("The charges could not be read."), { code: "INTERNAL" });
      },
    });
    const text = uiText.tinting.charges;

    expect(await screen.findByText("The charges could not be read.")).toBeTruthy();
    const save = screen.getByRole("button", { name: text.save });
    expect(save.hasAttribute("disabled")).toBe(true);
    expect(screen.getByRole("button", { name: text.addRow }).hasAttribute("disabled")).toBe(true);
    await userEvent.click(save);
    expect(saveCalls(fake)).toHaveLength(0);
  });

  it("reads the charges again on Retry and then allows Save", async () => {
    let hasFailed = false;
    renderScreen({
      "tint.charges.list": () => {
        if (hasFailed) {
          return { rules: [{ declaredQtyMilli: 4_000, declaredUom: "litre", chargePaise: 6_000 }] };
        }
        hasFailed = true;
        throw Object.assign(new Error("The charges could not be read."), { code: "INTERNAL" });
      },
    });
    const text = uiText.tinting.charges;

    await userEvent.click(await screen.findByRole("button", { name: text.retry }));

    expect(await screen.findByDisplayValue("60.00")).toBeTruthy();
    expect(screen.getByRole("button", { name: text.save }).hasAttribute("disabled")).toBe(false);
  });

  it("blocks Save and Add until the charges have loaded", async () => {
    renderScreen({ "tint.charges.list": () => new Promise<{ rules: ITintChargeRow[] }>(() => {}) });
    const text = uiText.tinting.charges;

    const save = await screen.findByRole("button", { name: text.save });

    expect(save.hasAttribute("disabled")).toBe(true);
    expect(screen.getByRole("button", { name: text.addRow }).hasAttribute("disabled")).toBe(true);
  });
});

describe("TintingScreen: shades (spec 002 T066)", () => {
  it("finds a shade and says whose custom shade it is", async () => {
    renderScreen();
    const text = uiText.tinting.shades;

    await userEvent.click(
      await screen.findByRole("tab", { name: new RegExp(`^${uiText.tinting.shadesTab}`) }),
    );
    await userEvent.type(await screen.findByRole("textbox", { name: text.find }), "sky");

    const row = (await screen.findByRole("rowheader", { name: "Sky Blue" })).closest("tr")!;
    expect(within(row).getByText("C-0001")).toBeTruthy();
    expect(within(row).getByText(text.customFor.replace("{label}", "Sharma"))).toBeTruthy();
  });
});
