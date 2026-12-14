import type { TokenPair } from "./common";

export type SessionRole = "BROKER" | "BDM";

export interface LoginBody {
  username: string;
  password: string;
}

export interface BrokerProfile {
  id: number;
  username: string;
  name: string;
  /** Show the BDM screens only for "BDM". */
  model: "STANDARD" | "BDM";
  isActive: boolean;
  role: "BROKER";
}

export interface BdmProfile {
  id: number;
  brokerId: number;
  username: string;
  name: string;
  email: string;
  phone: string | null;
  mustChangePassword: boolean;
}

/** POST /broker/auth/login (§3.1). Branch on `role`. */
export type LoginResponse =
  | { role: "BROKER"; mustChangePassword: boolean; broker: BrokerProfile; tokens: TokenPair }
  | { role: "BDM"; bdmId: number; mustChangePassword: boolean; bdm: BdmProfile; tokens: TokenPair };

/** POST /broker/bdm/password (§6.1). */
export interface ChangeOwnPasswordBody {
  currentPassword: string;
  password: string;
}

export interface ChangeOwnPasswordResponse {
  mustChangePassword: false;
  tokens: TokenPair;
}

/** Set someone else's password (BDM or client). */
export interface SetPasswordBody {
  password: string;
  mustChange: boolean;
}
