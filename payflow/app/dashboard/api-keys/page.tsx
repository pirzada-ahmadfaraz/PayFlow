"use client";

import { useState, useEffect } from "react";
import { toast } from "sonner";
import { useSupabase } from "@/components/providers/SupabaseProvider";
import { Button, Card, Input } from "@/components/ui";
import { StatusBadge } from "@/components/ui/StatusBadge";

interface ApiKey {
  id: string;
  name: string;
  public_key: string;
  secret_key_prefix: string;
  secret_key?: string; // Only present on creation
  mode: "test" | "live";
  permissions: string[];
  rate_limit: number;
  is_active: boolean;
  last_used_at: string | null;
  created_at: string;
}

export default function ApiKeysPage() {
  const { user, isLoading: isAuthLoading } = useSupabase();
  const [apiKeys, setApiKeys] = useState<ApiKey[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newKeyName, setNewKeyName] = useState("");
  const [newKeyMode, setNewKeyMode] = useState<"test" | "live">("test");
  const [newlyCreatedKey, setNewlyCreatedKey] = useState<ApiKey | null>(null);

  useEffect(() => {
    if (user) {
      loadApiKeys();
    }
  }, [user]);

  const loadApiKeys = async () => {
    setIsLoading(true);
    try {
      const response = await fetch("/api/v1/keys");
      const data = await response.json();
      if (response.ok) {
        setApiKeys(data.data || []);
      } else {
        toast.error(data.error || "Failed to load API keys");
      }
    } catch (err) {
      toast.error("Failed to load API keys");
    } finally {
      setIsLoading(false);
    }
  };

  const createApiKey = async () => {
    if (!newKeyName.trim()) {
      toast.error("Please enter a name for the API key");
      return;
    }

    setIsCreating(true);
    try {
      const response = await fetch("/api/v1/keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newKeyName, mode: newKeyMode }),
      });

      const data = await response.json();

      if (response.ok) {
        setNewlyCreatedKey(data);
        toast.success("API key created successfully!");
        loadApiKeys();
        setNewKeyName("");
        setShowCreateModal(false);
      } else {
        toast.error(data.error || "Failed to create API key");
      }
    } catch (err) {
      toast.error("Failed to create API key");
    } finally {
      setIsCreating(false);
    }
  };

  const deleteApiKey = async (keyId: string) => {
    if (!confirm("Are you sure you want to delete this API key? This action cannot be undone.")) {
      return;
    }

    try {
      const response = await fetch(`/api/v1/keys?id=${keyId}`, {
        method: "DELETE",
      });

      if (response.ok) {
        toast.success("API key deleted");
        loadApiKeys();
      } else {
        const data = await response.json();
        toast.error(data.error || "Failed to delete API key");
      }
    } catch (err) {
      toast.error("Failed to delete API key");
    }
  };

  const toggleApiKey = async (keyId: string, isActive: boolean) => {
    try {
      const response = await fetch("/api/v1/keys", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: keyId, is_active: !isActive }),
      });

      if (response.ok) {
        toast.success(isActive ? "API key disabled" : "API key enabled");
        loadApiKeys();
      } else {
        const data = await response.json();
        toast.error(data.error || "Failed to update API key");
      }
    } catch (err) {
      toast.error("Failed to update API key");
    }
  };

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast.success(`${label} copied to clipboard`);
  };

  if (isAuthLoading) {
    return (
      <div className="space-y-8">
        <div className="animate-fadeIn">
          <h1 className="text-display-sm font-bold text-text-primary">API Keys</h1>
          <p className="text-text-secondary mt-1">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between animate-fadeIn">
        <div>
          <h1 className="text-display-sm font-bold text-text-primary">API Keys</h1>
          <p className="text-text-secondary mt-1">
            Manage your API keys for integrating PayFlow into your applications
          </p>
        </div>
        <Button onClick={() => setShowCreateModal(true)}>
          Create API Key
        </Button>
      </div>

      {/* Newly Created Key Alert */}
      {newlyCreatedKey && newlyCreatedKey.secret_key && (
        <Card className="animate-fadeIn border-2 border-warning bg-warning-muted">
          <div className="flex items-start gap-4">
            <div className="w-10 h-10 rounded-xl bg-warning/20 flex items-center justify-center flex-shrink-0">
              <svg className="w-5 h-5 text-warning" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>
            <div className="flex-1">
              <h3 className="font-semibold text-warning mb-2">Save Your Secret Key Now!</h3>
              <p className="text-sm text-warning/80 mb-4">
                This is the only time your secret key will be shown. Copy it now and store it securely.
              </p>

              <div className="space-y-3">
                <div>
                  <label className="text-xs text-warning/60 uppercase tracking-wide">Public Key</label>
                  <div className="flex items-center gap-2 mt-1">
                    <code className="flex-1 p-2 rounded bg-bg-primary text-sm font-mono text-text-primary break-all">
                      {newlyCreatedKey.public_key}
                    </code>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => copyToClipboard(newlyCreatedKey.public_key, "Public key")}
                    >
                      Copy
                    </Button>
                  </div>
                </div>

                <div>
                  <label className="text-xs text-warning/60 uppercase tracking-wide">Secret Key</label>
                  <div className="flex items-center gap-2 mt-1">
                    <code className="flex-1 p-2 rounded bg-bg-primary text-sm font-mono text-text-primary break-all">
                      {newlyCreatedKey.secret_key}
                    </code>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => copyToClipboard(newlyCreatedKey.secret_key!, "Secret key")}
                    >
                      Copy
                    </Button>
                  </div>
                </div>
              </div>

              <Button
                className="mt-4"
                variant="secondary"
                onClick={() => setNewlyCreatedKey(null)}
              >
                I&apos;ve Saved My Key
              </Button>
            </div>
          </div>
        </Card>
      )}

      {/* API Keys List */}
      <Card className="animate-fadeIn delay-100">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-accent-muted flex items-center justify-center">
              <svg className="w-5 h-5 text-accent" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 5.25a3 3 0 013 3m3 0a6 6 0 01-7.029 5.912c-.563-.097-1.159.026-1.563.43L10.5 17.25H8.25v2.25H6v2.25H2.25v-2.818c0-.597.237-1.17.659-1.591l6.499-6.499c.404-.404.527-1 .43-1.563A6 6 0 1121.75 8.25z" />
              </svg>
            </div>
            <div>
              <h2 className="text-lg font-semibold text-text-primary">Your API Keys</h2>
              <p className="text-sm text-text-muted">{apiKeys.length} key{apiKeys.length !== 1 ? 's' : ''}</p>
            </div>
          </div>
          <button
            onClick={loadApiKeys}
            disabled={isLoading}
            className="p-2 rounded-lg hover:bg-bg-tertiary transition-colors text-text-muted hover:text-text-primary disabled:opacity-50"
          >
            <svg className={`w-5 h-5 ${isLoading ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99" />
            </svg>
          </button>
        </div>

        {isLoading ? (
          <div className="space-y-4">
            {[1, 2].map((i) => (
              <div key={i} className="h-24 bg-bg-tertiary rounded-xl animate-shimmer" />
            ))}
          </div>
        ) : apiKeys.length === 0 ? (
          <div className="text-center py-12">
            <div className="w-16 h-16 rounded-2xl bg-bg-tertiary flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 5.25a3 3 0 013 3m3 0a6 6 0 01-7.029 5.912c-.563-.097-1.159.026-1.563.43L10.5 17.25H8.25v2.25H6v2.25H2.25v-2.818c0-.597.237-1.17.659-1.591l6.499-6.499c.404-.404.527-1 .43-1.563A6 6 0 1121.75 8.25z" />
              </svg>
            </div>
            <p className="text-text-secondary font-medium">No API keys yet</p>
            <p className="text-sm text-text-muted mt-1">Create your first API key to start integrating</p>
          </div>
        ) : (
          <div className="space-y-4">
            {apiKeys.map((key) => (
              <div
                key={key.id}
                className={`p-4 rounded-xl border-2 transition-all ${
                  key.is_active ? 'border-border' : 'border-border bg-bg-tertiary/50 opacity-60'
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-2">
                      <h3 className="font-medium text-text-primary">{key.name}</h3>
                      <StatusBadge status={key.mode === "live" ? "paid" : "pending"} size="sm">
                        {key.mode}
                      </StatusBadge>
                      {!key.is_active && (
                        <StatusBadge status="expired" size="sm">Disabled</StatusBadge>
                      )}
                    </div>

                    <div className="space-y-1 text-sm">
                      <div className="flex items-center gap-2">
                        <span className="text-text-muted">Public:</span>
                        <code className="font-mono text-text-secondary">{key.public_key}</code>
                        <button
                          onClick={() => copyToClipboard(key.public_key, "Public key")}
                          className="text-accent hover:text-accent-hover"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                          </svg>
                        </button>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-text-muted">Secret:</span>
                        <code className="font-mono text-text-secondary">{key.secret_key_prefix}</code>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 mt-3 text-xs text-text-muted">
                      <span>Created {new Date(key.created_at).toLocaleDateString()}</span>
                      {key.last_used_at && (
                        <span>Last used {new Date(key.last_used_at).toLocaleDateString()}</span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => toggleApiKey(key.id, key.is_active)}
                    >
                      {key.is_active ? "Disable" : "Enable"}
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => deleteApiKey(key.id)}
                    >
                      Delete
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Documentation Card */}
      <Card className="animate-fadeIn delay-200">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-cyan-muted flex items-center justify-center">
            <svg className="w-5 h-5 text-cyan" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.042A8.967 8.967 0 006 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 016 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 016-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0018 18a8.967 8.967 0 00-6 2.292m0-14.25v14.25" />
            </svg>
          </div>
          <div>
            <h2 className="text-lg font-semibold text-text-primary">Quick Start</h2>
            <p className="text-sm text-text-muted">How to use your API keys</p>
          </div>
        </div>

        <div className="bg-bg-tertiary rounded-xl p-4 font-mono text-sm overflow-x-auto">
          <pre className="text-text-secondary">
{`# Create a checkout session
curl -X POST https://your-domain.com/api/v1/checkout/sessions \\
  -H "Authorization: Bearer sk_test_your_secret_key" \\
  -H "Content-Type: application/json" \\
  -d '{
    "amount": 10.00,
    "currency": "ADA",
    "description": "Test Payment",
    "success_url": "https://your-site.com/success",
    "cancel_url": "https://your-site.com/cancel"
  }'`}
          </pre>
        </div>
      </Card>

      {/* Create Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <Card className="w-full max-w-md animate-fadeIn">
            <h2 className="text-xl font-semibold text-text-primary mb-4">Create API Key</h2>

            <div className="space-y-4">
              <Input
                label="Key Name"
                placeholder="e.g., Production Key, My Store"
                value={newKeyName}
                onChange={(e) => setNewKeyName(e.target.value)}
              />

              <div>
                <label className="block text-sm font-medium text-text-secondary mb-2">Mode</label>
                <div className="flex gap-3">
                  <button
                    onClick={() => setNewKeyMode("test")}
                    className={`flex-1 p-3 rounded-xl border-2 transition-all ${
                      newKeyMode === "test"
                        ? "border-accent bg-accent-muted"
                        : "border-border hover:border-border-hover"
                    }`}
                  >
                    <div className="font-medium text-text-primary">Test</div>
                    <div className="text-xs text-text-muted">For development</div>
                  </button>
                  <button
                    onClick={() => setNewKeyMode("live")}
                    className={`flex-1 p-3 rounded-xl border-2 transition-all ${
                      newKeyMode === "live"
                        ? "border-accent bg-accent-muted"
                        : "border-border hover:border-border-hover"
                    }`}
                  >
                    <div className="font-medium text-text-primary">Live</div>
                    <div className="text-xs text-text-muted">For production</div>
                  </button>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 mt-6">
              <Button variant="secondary" onClick={() => setShowCreateModal(false)}>
                Cancel
              </Button>
              <Button onClick={createApiKey} loading={isCreating}>
                Create Key
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
