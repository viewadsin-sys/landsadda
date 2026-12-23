/**
 * Permission checks for authenticated users.
 * `*` grants every permission and is reserved for the Super Admin role.
 */
export function hasPermission(
  user: { permissions: readonly string[] },
  permission: string,
): boolean {
  return user.permissions.includes('*') || user.permissions.includes(permission);
}
