export function hasPermission(permissions: string[] | undefined, required: string): boolean {
  if (!permissions) return false;
  return permissions.includes(required);
}

export function hasAnyPermission(permissions: string[] | undefined, required: string[]): boolean {
  if (!permissions) return false;
  return required.some((r) => permissions.includes(r));
}
