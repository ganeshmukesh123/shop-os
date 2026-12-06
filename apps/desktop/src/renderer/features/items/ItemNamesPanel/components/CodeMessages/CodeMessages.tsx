import { StatusMessage } from "../../../../../shared/components/StatusMessage";
import { uiText } from "../../../../../shared/text/strings";
import type { ICodeMessagesProps } from "./types";
import { CODE_MESSAGES_TEST_IDS as TEST_IDS } from "./constants";

/** After a save: each code shared with another item, and any error (T049). */
export function CodeMessages({ shared, error }: ICodeMessagesProps) {
  const text = uiText.names;
  return (
    <>
      {shared.map((message) => (
        <StatusMessage
          testId={TEST_IDS.sharedMessage}
          key={message}
          role="warning"
          label={text.sharedLabel}
        >
          {message}
        </StatusMessage>
      ))}
      {error && (
        <StatusMessage testId={TEST_IDS.errorMessage} role="danger" label={text.errorLabel}>
          {error}
        </StatusMessage>
      )}
    </>
  );
}
