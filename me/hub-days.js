// Days as plain text, so nothing shifts with the time zone of the device.
export const shift = (day, n) => new Date(Date.parse(day) + n * 86400000).toISOString().slice(0, 10);
