// src/lib/user.ts
import api from "./api";
import type { User } from "../types";

export const userService = {
  async getUserInfo(userId: number): Promise<User | null> {
    try {
      console.log("userService.getUserInfo -> called with userId:", userId);
      // call the correct route that your backend router exposes: /user-info/:id
      const response = await api.get(`/user-info/${userId}`);
      console.log("userService.getUserInfo -> response:", response?.data);
      if (response?.data?.user) {
        return response.data.user as User;
      }
      console.warn("userService.getUserInfo -> unexpected response shape", response?.data);
      return null;
    } catch (err: any) {
      console.error("userService.getUserInfo -> error", err?.response ?? err);
      return null;
    }
  },
  
};
