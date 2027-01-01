export function notify(message) {
  window.dispatchEvent(new CustomEvent("business:notice", {detail:message}));
}
