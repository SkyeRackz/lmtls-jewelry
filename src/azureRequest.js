// Invalidates both the HTTP request and callbacks already queued by the browser.
export function createAzureRequest() {
  let version = 0, controller = null;
  return {
    cancel() { version++; controller?.abort(); controller = null; },
    begin() {
      this.cancel(); controller = new AbortController();
      const current = version;
      return { signal: controller.signal, current: () => current === version };
    },
  };
}
