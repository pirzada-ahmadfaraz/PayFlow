"use client";

import { useState, useEffect } from "react";
import { toast } from "sonner";
import { useSupabase } from "@/components/providers/SupabaseProvider";
import { Button, Card, Input } from "@/components/ui";
import type { Database } from "@/lib/supabase/types";

type Profile = Database["public"]["Tables"]["profiles"]["Row"];

export default function SettingsPage() {
  const { supabase, user } = useSupabase();
  const [isLoading, setIsLoading] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [formData, setFormData] = useState({
    displayName: "",
    businessName: "",
    defaultWalletAddress: "",
  });

  useEffect(() => {
    if (user) {
      loadProfile();
    }
  }, [user]);

  const loadProfile = async () => {
    if (!user) return;

    const { data, error } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .single();

    if (data) {
      setProfile(data as any);
      const profileData = data as any;
      setFormData({
        displayName: profileData.display_name || "",
        businessName: profileData.business_name || "",
        defaultWalletAddress: profileData.default_wallet_address || "",
      });
    }
  };

  const handleSave = async () => {
    if (!user) return;

    setIsLoading(true);
    try {
      const { error } = await (supabase as any)
        .from("profiles")
        .update({
          display_name: formData.displayName || null,
          business_name: formData.businessName || null,
          default_wallet_address: formData.defaultWalletAddress || null,
        })
        .eq("id", user.id);

      if (error) {
        toast.error("Failed to update profile");
        return;
      }

      toast.success("Profile updated successfully");
      loadProfile();
    } catch (err) {
      toast.error("An error occurred");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-8">
      {/* Header */}
      <div className="animate-fadeIn">
        <h1 className="text-display-sm font-bold text-text-primary">Settings</h1>
        <p className="text-text-secondary mt-1">Manage your account and preferences</p>
      </div>

      {/* Profile Settings */}
      <Card variant="elevated" className="animate-fadeIn delay-100">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-xl bg-accent-muted flex items-center justify-center">
            <svg className="w-5 h-5 text-accent" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
            </svg>
          </div>
          <div>
            <h2 className="text-lg font-semibold text-text-primary">Profile</h2>
            <p className="text-sm text-text-muted">Your personal information</p>
          </div>
        </div>
        
        <div className="space-y-5">
          <Input
            label="Email"
            type="email"
            value={user?.email || ""}
            disabled
            hint="Email cannot be changed"
          />

          <Input
            label="Display Name"
            type="text"
            placeholder="Your name"
            value={formData.displayName}
            onChange={(e) =>
              setFormData({ ...formData, displayName: e.target.value })
            }
          />

          <Input
            label="Business Name"
            type="text"
            placeholder="Your business name"
            value={formData.businessName}
            onChange={(e) =>
              setFormData({ ...formData, businessName: e.target.value })
            }
            hint="This will appear on your invoices"
          />

          <Input
            label="Default Withdrawal Address"
            type="text"
            placeholder="addr1..."
            value={formData.defaultWalletAddress}
            onChange={(e) =>
              setFormData({ ...formData, defaultWalletAddress: e.target.value })
            }
            hint="Your Cardano wallet address for withdrawals"
          />

          <Button onClick={handleSave} loading={isLoading}>
            Save Changes
          </Button>
        </div>
      </Card>

      {/* Account Info */}
      <Card className="animate-fadeIn delay-200">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-xl bg-cyan-muted flex items-center justify-center">
            <svg className="w-5 h-5 text-cyan" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M11.25 11.25l.041-.02a.75.75 0 011.063.852l-.708 2.836a.75.75 0 001.063.853l.041-.021M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9-3.75h.008v.008H12V8.25z" />
            </svg>
          </div>
          <div>
            <h2 className="text-lg font-semibold text-text-primary">Account</h2>
            <p className="text-sm text-text-muted">Account details and information</p>
          </div>
        </div>
        
        <div className="space-y-1">
          <div className="flex justify-between py-3 border-b border-border">
            <span className="text-text-muted">Account ID</span>
            <span className="font-mono text-text-secondary">{user?.id?.slice(0, 8)}...</span>
          </div>
          <div className="flex justify-between py-3 border-b border-border">
            <span className="text-text-muted">Created</span>
            <span className="text-text-secondary">
              {profile?.created_at
                ? new Date(profile.created_at).toLocaleDateString('en-US', {
                    month: 'long',
                    day: 'numeric',
                    year: 'numeric'
                  })
                : "-"}
            </span>
          </div>
          <div className="flex justify-between py-3">
            <span className="text-text-muted">Last Updated</span>
            <span className="text-text-secondary">
              {profile?.updated_at
                ? new Date(profile.updated_at).toLocaleDateString('en-US', {
                    month: 'long',
                    day: 'numeric',
                    year: 'numeric'
                  })
                : "-"}
            </span>
          </div>
        </div>
      </Card>

      {/* Danger Zone */}
      <Card className="border-error/30 animate-fadeIn delay-300">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-xl bg-error-muted flex items-center justify-center">
            <svg className="w-5 h-5 text-error" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
            </svg>
          </div>
          <div>
            <h2 className="text-lg font-semibold text-error">Danger Zone</h2>
            <p className="text-sm text-text-muted">Irreversible and destructive actions</p>
          </div>
        </div>
        
        <p className="text-sm text-text-secondary mb-4">
          Once you delete your account, there is no going back. Please be certain.
        </p>
        <Button
          variant="danger"
          onClick={() => toast.error("Account deletion is not available yet")}
        >
          Delete Account
        </Button>
      </Card>
    </div>
  );
}
