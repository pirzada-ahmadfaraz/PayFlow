export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type InvoiceStatus = "pending" | "paid" | "partial" | "overpaid" | "expired" | "cancelled";
export type PaymentStatus = "pending" | "confirmed" | "failed";
export type WithdrawalStatus = "pending" | "processing" | "completed" | "failed";

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          email: string;
          display_name: string | null;
          business_name: string | null;
          default_wallet_address: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          email: string;
          display_name?: string | null;
          business_name?: string | null;
          default_wallet_address?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          email?: string;
          display_name?: string | null;
          business_name?: string | null;
          default_wallet_address?: string | null;
          created_at?: string;
          updated_at?: string;
        };
      };
      invoices: {
        Row: {
          id: string;
          user_id: string;
          invoice_number: number;
          amount: string;
          currency: string;
          memo: string;
          item_name: string;
          status: InvoiceStatus;
          expires_at: string | null;
          recipient_email: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          invoice_number?: number;
          amount: string;
          currency: string;
          memo?: string;
          item_name: string;
          status?: InvoiceStatus;
          expires_at?: string | null;
          recipient_email?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          invoice_number?: number;
          amount?: string;
          currency?: string;
          memo?: string;
          item_name?: string;
          status?: InvoiceStatus;
          expires_at?: string | null;
          recipient_email?: string | null;
          created_at?: string;
          updated_at?: string;
        };
      };
      invoice_addresses: {
        Row: {
          id: string;
          invoice_id: string;
          address: string;
          derivation_path: string;
          derivation_index: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          invoice_id: string;
          address: string;
          derivation_path: string;
          derivation_index: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          invoice_id?: string;
          address?: string;
          derivation_path?: string;
          derivation_index?: number;
          created_at?: string;
        };
      };
      payments: {
        Row: {
          id: string;
          invoice_id: string;
          tx_hash: string;
          amount: string;
          currency: string;
          status: PaymentStatus;
          confirmations: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          invoice_id: string;
          tx_hash: string;
          amount: string;
          currency: string;
          status?: PaymentStatus;
          confirmations?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          invoice_id?: string;
          tx_hash?: string;
          amount?: string;
          currency?: string;
          status?: PaymentStatus;
          confirmations?: number;
          created_at?: string;
          updated_at?: string;
        };
      };
      withdrawals: {
        Row: {
          id: string;
          user_id: string;
          invoice_ids: string[];
          destination_address: string;
          amount: string;
          currency: string;
          tx_hash: string | null;
          status: WithdrawalStatus;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          invoice_ids: string[];
          destination_address: string;
          amount: string;
          currency: string;
          tx_hash?: string | null;
          status?: WithdrawalStatus;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          invoice_ids?: string[];
          destination_address?: string;
          amount?: string;
          currency?: string;
          tx_hash?: string | null;
          status?: WithdrawalStatus;
          created_at?: string;
          updated_at?: string;
        };
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      get_next_invoice_number: {
        Args: { p_user_id: string };
        Returns: number;
      };
    };
    Enums: {
      invoice_status: InvoiceStatus;
      payment_status: PaymentStatus;
      withdrawal_status: WithdrawalStatus;
    };
  };
}

