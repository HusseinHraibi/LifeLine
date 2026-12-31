export const categories = {
  general: 'General inquiry',
  technical: 'Technical issue',
  report: 'Report a request'
};

export const requestStatuses = { open: 'Open', fulfilled: 'Fulfilled', cancelled: 'Cancelled' };

export function statusLabel(status) {
  return status.charAt(0).toUpperCase() + status.slice(1);
}
