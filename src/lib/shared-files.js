export const shareLifetime = 7 * 24 * 60 * 60 * 1000;
export const shareID = /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/;

export function isShareFilename(name) {
  return Boolean(name) && name !== '.' && name !== '..' && !/[/\\\x00-\x1f\x7f]/.test(name);
}
