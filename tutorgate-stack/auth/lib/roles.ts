export type UserRole = "parent" | "student" | "teacher" | "admin" | "reviewer";

export const ROLES: UserRole[] = ["parent", "student", "teacher", "admin", "reviewer"];

export function isRole(value: string): value is UserRole {
  return (ROLES as string[]).includes(value);
}