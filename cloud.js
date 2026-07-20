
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
      window.MENT_SUPABASE_ANON_KEY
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
    const redirectTo = location.origin + location.pathname;
    const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo });
    if (error) throw error;
  }

  async function loadProfile(userId) {
    const { data, error } = await client
      .from("profiles")
      .select("id, full_name, role, organisation_id, active, permissions")
      .eq("id", userId)
      .single();
    if (error) throw error;
    if (!data.active) throw new Error("This account is inactive.");
    profile = data;
    return profile;
  }

  async function currentSession() {
    if (!client) return null;
    const { data } = await client.auth.getSession();
    if (!data.session) return null;
    await loadProfile(data.session.user.id);
    return { user: data.session.user, profile };
  }

  async function loadState() {
    if (!client || !profile) return null;
    const { data, error } = await client
      .from("organisation_state")
      .select("state")
      .eq("organisation_id", profile.organisation_id)
      .maybeSingle();
    if (error) throw error;
    return data?.state || null;
  }

  async function saveState(state) {
    if (!client || !profile) return;
    const { error } = await client
      .from("organisation_state")
      .upsert({
        organisation_id: profile.organisation_id,
        state,
        updated_by: profile.id,
        updated_at: new Date().toISOString()
      }, { onConflict: "organisation_id" });
    if (error) throw error;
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
      .select("id, full_name, email, role, active, permissions")
      .single();
    if (error) throw error;
    return data;
  }

  async function listProfiles() {
    const { data, error } = await client
      .from("profiles")
      .select("id, full_name, email, role, active, permissions")
      .order("full_name");
    if (error) throw error;
    return data;
  }

  return {
    init, configured, signIn, signOut, resetPassword,
    currentSession, loadState, saveState, sendTaskNotification, listProfiles, updateProfile,
    get profile() { return profile; }
  };
})();
