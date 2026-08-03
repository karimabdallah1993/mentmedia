
window.MentCloud = (() => {
  let client = null;
  let profile = null;
  const configured = () =>
    window.MENT_SUPABASE_URL &&
    window.MENT_SUPABASE_ANON_KEY &&
    !window.MENT_SUPABASE_URL.includes("YOUR_");

  function init() {
    if (!configured()) return false;
    client = window.supabase.createClient(
      window.MENT_SUPABASE_URL,
      window.MENT_SUPABASE_ANON_KEY,
      {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
          storageKey: "ment-auth-session"
        },
        global: { headers: { "X-Client-Info": "ment-web-password-security-v1" } }
      }
    );
    return true;
  }

  async function signIn(email, password) {
    if (!client) throw new Error("Supabase is not configured.");
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    if (error) throw error;
    await loadProfile(data.user.id);
    return { user: data.user, profile };
  }

  async function signOut() {
    if (client) await client.auth.signOut();
    profile = null;
  }

  async function resetPassword(email) {
    if (!client) throw new Error("Supabase is not configured.");
    const recoveryUrl = new URL(location.pathname || "/", location.origin);
    recoveryUrl.searchParams.set("password-recovery", "1");
    const { error } = await client.auth.resetPasswordForEmail(email, {
      redirectTo: recoveryUrl.toString()
    });
    if (error) throw error;
  }

  async function updatePassword(newPassword, currentPassword) {
    if (!client) throw new Error("Supabase is not configured.");
    const attributes = { password: newPassword };
    if (currentPassword) attributes.current_password = currentPassword;
    const { data, error } = await client.auth.updateUser(attributes);
    if (error) throw error;
    return data.user;
  }

  function onAuthStateChange(callback) {
    if (!client) return null;
    const { data } = client.auth.onAuthStateChange((event, session) => {
      if (typeof callback === "function") callback(event, session);
    });
    return data?.subscription || null;
  }

  async function loadProfile(userId) {
    const { data, error } = await client
      .from("profiles")
      .select("id, full_name, role, organisation_id, active, permissions")
      .eq("id", userId)
      .single();
    if (error) throw error;
    if (!data.active) throw new Error("This account is inactive.");
    if (!data.organisation_id) throw new Error("No organisation is assigned to this account.");
    if (!["Admin", "Manager", "Staff", "Freelancer"].includes(data.role)) {
      throw new Error("This account has an invalid role.");
    }
    profile = data;
    return profile;
  }

  async function currentSession() {
    if (!client) return null;
    const { data, error } = await client.auth.getSession();
    if (error) throw error;
    if (!data.session) return null;
    await loadProfile(data.session.user.id);
    return { user: data.session.user, profile };
  }

  async function hasAuthSession() {
    if (!client) return false;
    const { data, error } = await client.auth.getSession();
    if (error) throw error;
    return Boolean(data.session);
  }

  let lastStateUpdatedAt = null;

  async function loadState() {
    if (!client || !profile) return null;
    const { data, error } = await client.rpc("load_organisation_state");
    if (error) throw error;
    const row = Array.isArray(data) ? data[0] : data;
    lastStateUpdatedAt = row?.updated_at || null;
    return row?.state || null;
  }

  async function saveState(state) {
    if (!client || !profile) return;
    const { data, error } = await client.rpc("save_organisation_state", {
      p_state: state,
      p_expected_updated_at: lastStateUpdatedAt
    });
    if (error) throw error;
    const row = Array.isArray(data) ? data[0] : data;
    lastStateUpdatedAt = row?.updated_at || lastStateUpdatedAt;
  }


  async function sendTaskNotification(task) {
    if (!client || !profile) throw new Error("Supabase is not configured.");
    if (!task?.mentionEmail) return null;
    const { data, error } = await client.functions.invoke("send-task-notification", {
      body: {
        task,
        organisation_id: profile.organisation_id,
        sender_name: profile.full_name || "Ment Team"
      }
    });
    if (error) throw error;
    return data;
  }


  async function updateProfile(userId, updates) {
    if (!client || !profile) throw new Error("Supabase is not configured.");
    const payload = {
      full_name: updates.full_name,
      role: updates.role,
      active: updates.active,
      permissions: Array.isArray(updates.permissions) ? updates.permissions : []
    };
    const { data, error } = await client
      .from("profiles")
      .update(payload)
      .eq("id", userId)
      .eq("organisation_id", profile.organisation_id)
      .select("id, full_name, email, role, active, permissions")
      .single();
    if (error) throw error;
    return data;
  }

  async function listProfiles() {
    const { data, error } = await client
      .from("profiles")
      .select("id, full_name, email, role, active, permissions")
      .eq("organisation_id", profile.organisation_id)
      .order("full_name");
    if (error) throw error;
    return data;
  }


  async function loadClients() {
    if (!client || !profile) return [];
    const { data, error } = await client
      .from("clients")
      .select("*")
      .eq("organisation_id", profile.organisation_id)
      .order("name");
    if (error) throw error;
    return (data || []).map(row => ({
      id: row.id,
      name: row.name || "",
      industry: row.industry || "",
      contactName: row.contact_name || "",
      email: row.email || "",
      phone: row.phone || "",
      website: row.website || "",
      careersUrl: row.careers_url || "",
      logoUrl: row.logo_url || "",
      logoText: row.logo_text || "",
      brandPrimary: row.brand_primary || "#111827",
      brandSecondary: row.brand_secondary || "#d4a72c",
      brandAccent: row.brand_accent || "#ffffff",
      brandFont: row.brand_font || "",
      webFont: row.web_font || "Arial, Helvetica, sans-serif",
      tagline: row.tagline || "",
      brief: row.brief || "",
      careersBrief: row.careers_brief || "",
      notes: row.notes || "",
      createdAt: row.created_at,
      updatedAt: row.updated_at
    }));
  }

  async function saveClientRecord(record) {
    if (!client || !profile) throw new Error("Supabase is not configured.");
    const payload = {
      organisation_id: profile.organisation_id,
      name: record.name || "",
      industry: record.industry || "",
      contact_name: record.contactName || "",
      email: record.email || "",
      phone: record.phone || "",
      website: record.website || "",
      careers_url: record.careersUrl || "",
      logo_url: record.logoUrl || "",
      logo_text: record.logoText || "",
      brand_primary: record.brandPrimary || "#111827",
      brand_secondary: record.brandSecondary || "#d4a72c",
      brand_accent: record.brandAccent || "#ffffff",
      brand_font: record.brandFont || "",
      web_font: record.webFont || "Arial, Helvetica, sans-serif",
      tagline: record.tagline || "",
      brief: record.brief || "",
      careers_brief: record.careersBrief || "",
      notes: record.notes || "",
      updated_by: profile.id,
      updated_at: new Date().toISOString()
    };
    if (record.id && /^[0-9a-f-]{36}$/i.test(String(record.id))) payload.id = record.id;
    const { data, error } = await client
      .from("clients")
      .upsert(payload, { onConflict: "id" })
      .select("*")
      .single();
    if (error) throw error;
    return data;
  }

  async function deleteClientRecord(clientId) {
    if (!client || !profile) throw new Error("Supabase is not configured.");
    const { error } = await client
      .from("clients")
      .delete()
      .eq("id", clientId)
      .eq("organisation_id", profile.organisation_id);
    if (error) throw error;
    return true;
  }

  async function seedDefaultClients() {
    if (!client || !profile) throw new Error("Supabase is not configured.");
    const { data, error } = await client.rpc("seed_ment_default_clients");
    if (error) throw error;
    return data;
  }


  async function loadChatMessages(limit = 100) {
    if (!client || !profile) return [];
    const safeLimit = Math.min(Math.max(Number(limit) || 100, 1), 200);
    const { data, error } = await client
      .from("chat_messages")
      .select("id, organisation_id, sender_id, sender_name, body, reply_to, created_at")
      .eq("organisation_id", profile.organisation_id)
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .limit(safeLimit);
    if (error) throw error;
    return (data || []).reverse();
  }

  async function sendChatMessage(body, replyTo = null) {
    if (!client || !profile) throw new Error("Supabase is not configured.");
    const cleanBody = String(body || "").trim();
    if (!cleanBody) throw new Error("Message cannot be empty.");
    if (cleanBody.length > 2000) throw new Error("Message is too long.");
    const payload = {
      organisation_id: profile.organisation_id,
      sender_id: profile.id,
      sender_name: profile.full_name || "Ment Team",
      body: cleanBody,
      reply_to: replyTo || null
    };
    const { data, error } = await client
      .from("chat_messages")
      .insert(payload)
      .select("id, organisation_id, sender_id, sender_name, body, reply_to, created_at")
      .single();
    if (error) throw error;
    return data;
  }

  function subscribeChatMessages(onMessage, onStatus) {
    if (!client || !profile) return null;
    const channel = client
      .channel(`ment-chat-${profile.organisation_id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "chat_messages",
          filter: `organisation_id=eq.${profile.organisation_id}`
        },
        payload => {
          if (payload?.new && typeof onMessage === "function") onMessage(payload.new);
        }
      )
      .subscribe(status => {
        if (typeof onStatus === "function") onStatus(status);
      });
    return channel;
  }

  async function unsubscribeChat(channel) {
    if (client && channel) await client.removeChannel(channel);
  }

  return {
    init, configured, signIn, signOut, resetPassword, updatePassword, onAuthStateChange,
    currentSession, hasAuthSession, loadState, saveState, loadClients, saveClientRecord, deleteClientRecord, seedDefaultClients, sendTaskNotification, listProfiles, updateProfile,
    loadChatMessages, sendChatMessage, subscribeChatMessages, unsubscribeChat,
    get profile() { return profile; }
  };
})();
