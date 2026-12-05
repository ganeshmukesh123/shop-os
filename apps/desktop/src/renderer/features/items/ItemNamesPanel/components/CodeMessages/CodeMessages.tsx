import { StatusMessage } from "../../../../../shared/components/StatusMessage";
import { uiText } from "../../../../../shared/text/strings";
import type { ICodeMessagesProps } from "./types";

/** After a save: each code shared with another item, and any error (T049). */
export function CodeMessages({ shared, error }: ICodeMessagesProps) {
  const text = uiText.names;
  return (
    <>
      {shared.map((message) => (
        <StatusMessage key={message} role="warning" label={text.sharedLabel}>
          {message}
        </StatusMessage>
      ))}
      {error && (
        <StatusMessage role="danger" label={text.errorLabel}>
          {error}
        </StatusMessage>
      )}
    </>
  );
}
