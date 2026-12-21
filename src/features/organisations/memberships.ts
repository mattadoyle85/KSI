/**
 * A signed-in person's own organisation connections: the charities and
 * campaigns they own, help run or support. Backed by GET /users/me/memberships,
 * which returns charities in the same shape as the `Charity` directory type plus
 * a `role`, so rows can reuse the charity row style from Discover.
 */
import { api } from "@/lib/api";
import type { Charity } from "@/features/give/useCharities";

export type CharityRole = "owner" | "admin" | "supporter";
export type CampaignRole = "admin" | "supporter";

/** A charity the viewer is connected to (directory `Charity` shape + their role). */
export type MemberCharity = Charity & { role: CharityRole };

export type MemberCampaign = {
  id: string;
  title: string;
  charityId: string;
  charityName: string;
  role: CampaignRole;
};

export type Memberships = {
  charities: MemberCharity[];
  campaigns: MemberCampaign[];
};

export function fetchMemberships(): Promise<Memberships> {
  return api.get<Memberships>("/users/me/memberships");
}
