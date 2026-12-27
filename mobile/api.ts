import { create } from 'axios';
import * as SecureStore from 'expo-secure-store';

const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:5000/api';
const TOKEN_KEY = 'samaj-admin-access-token';

export const api = create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
  timeout: 15000,
});

let authToken: string | null = null;

api.interceptors.request.use((config) => {
  if (authToken) config.headers.Authorization = `Bearer ${authToken}`;
  return config;
});

export async function getStoredAuthToken() {
  return SecureStore.getItemAsync(TOKEN_KEY);
}

export async function setAuthToken(token: string) {
  await SecureStore.setItemAsync(TOKEN_KEY, token);
  authToken = token;
}

export async function clearAuthToken() {
  authToken = null;
  await SecureStore.deleteItemAsync(TOKEN_KEY);
}

export interface DashboardSummary {
  society_summary?: {
    active_members?: number;
    total_cash_collected?: number;
    total_pending_collection?: number;
    total_loan_outstanding?: number;
  };
  current_month?: {
    total_expected?: number;
    total_collected?: number;
    total_pending?: number;
    total_members?: number;
    paid_count?: number;
    pending_count?: number;
  };
}

export interface Member {
  id: number;
  member_id: string;
  full_name: string;
  mobile?: string;
  is_active: boolean;
  total_pending?: number;
  remaining_loan?: number;
}

export interface Collection {
  collection_id: number;
  member_id: number;
  member_code: string;
  member_name: string;
  mobile?: string;
  total_amount: number;
  cash_received: number;
  payment_status: string;
  remarks?: string;
}
