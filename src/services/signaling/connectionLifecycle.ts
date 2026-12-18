/**
 * Prevents Host/Client screen unmount from tearing down TCP when navigating
 * into the Call screen after an accepted join.
 */
let preserveSignalingConnection = false;

export function setPreserveSignalingConnection(value: boolean): void {
  preserveSignalingConnection = value;
}

export function shouldPreserveSignalingConnection(): boolean {
  return preserveSignalingConnection;
}
