(() => {
  "use strict";

  const MIN_PASSWORD_LENGTH = 12;
  let recoveryMode = false;
  let authSubscription = null;

  const $ = (id) => document.getElementById(id);

  function message(text, isError = false) {
    const box = $("passwordMessage");
    if (!box) return;
    box.textContent = text || "";
    box.classList.toggle("is-error", Boolean(isError));
    box.classList.toggle("is-success", Boolean(text) && !isError);
  }

  function clearSensitiveFields() {
    ["currentPassword", "newPassword", "confirmPassword"].forEach((id) => {
      const field = $(id);
      if (field) field.value = "";
    });
  }

  function openPasswordModal(mode = "change") {
    const modal = $("passwordSecurityModal");
    if (!modal) return;

    recoveryMode = mode === "recovery";
    clearSensitiveFields();
    message("");

    $("passwordModalTitle").textContent = recoveryMode ? "Set a new password" : "Change password";
    $("passwordModalSubtitle").textContent = recoveryMode
      ? "Choose a new password to finish recovering your Ment account."
      : "Confirm your current password, then choose a new one.";
    $("currentPasswordField").hidden = recoveryMode;
    $("currentPassword").required = !recoveryMode;
    $("passwordModalClose").hidden = recoveryMode;
    $("passwordCancelBtn").hidden = recoveryMode;

    modal.hidden = false;
    modal.setAttribute("aria-hidden", "false");
    document.body.classList.add("password-modal-open");
    setTimeout(() => $(recoveryMode ? "newPassword" : "currentPassword")?.focus(), 20);
  }

  function closePasswordModal() {
    if (recoveryMode) return;
    const modal = $("passwordSecurityModal");
    if (!modal) return;
    clearSensitiveFields();
    message("");
    modal.hidden = true;
    modal.setAttribute("aria-hidden", "true");
    document.body.classList.remove("password-modal-open");
  }

  function passwordValidation(newPassword, confirmation) {
    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      return `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
    }
    if (!/[a-z]/.test(newPassword) || !/[A-Z]/.test(newPassword) || !/\d/.test(newPassword)) {
      return "Use uppercase and lowercase letters plus at least one number.";
    }
    if (newPassword !== confirmation) return "The new passwords do not match.";
    return "";
  }

  async function requestPasswordReset() {
    const emailField = $("loginEmail");
    const status = $("loginError");
    const button = $("resetPasswordBtn");
    const email = String(emailField?.value || "").trim();

    if (!email || !emailField?.checkValidity()) {
      if (status) status.textContent = "Enter a valid email address first.";
      emailField?.focus();
      return;
    }

    if (!window.MentCloud?.resetPassword) {
      if (status) status.textContent = "Password recovery is not available right now.";
      return;
    }

    const originalText = button.textContent;
    button.disabled = true;
    button.textContent = "Sending...";
    if (status) status.textContent = "";

    try {
      await window.MentCloud.resetPassword(email);
      if (status) {
        status.textContent = "If this email belongs to a Ment account, a secure reset link has been sent.";
      }
    } catch (error) {
      const isRateLimit = /rate limit/i.test(error?.message || "");
      if (!isRateLimit) console.error("Password recovery request failed:", error);
      if (status) {
        status.textContent = isRateLimit
          ? "Too many recovery emails were requested. Please wait a few minutes and try again."
          : (error?.message || "Unable to send the reset email. Please try again.");
      }
    } finally {
      button.disabled = false;
      button.textContent = originalText;
    }
  }

  async function submitPasswordChange(event) {
    event.preventDefault();
    const submit = $("passwordSubmitBtn");
    const currentPassword = $("currentPassword").value;
    const newPassword = $("newPassword").value;
    const confirmation = $("confirmPassword").value;
    const validationError = passwordValidation(newPassword, confirmation);

    if (validationError) {
      message(validationError, true);
      return;
    }
    if (!recoveryMode && !currentPassword) {
      message("Enter your current password.", true);
      return;
    }
    if (!window.MentCloud?.updatePassword) {
      message("Password change is not available right now.", true);
      return;
    }

    const originalText = submit.textContent;
    submit.disabled = true;
    submit.textContent = "Saving...";
    message("");

    try {
      await window.MentCloud.updatePassword(newPassword, recoveryMode ? undefined : currentPassword);
      message("Password updated successfully. Please sign in again.", false);
      clearSensitiveFields();
      await window.MentCloud.signOut();
      setTimeout(() => {
        const cleanUrl = location.origin + location.pathname;
        history.replaceState({}, document.title, cleanUrl);
        location.reload();
      }, 1200);
    } catch (error) {
      console.error("Password update failed:", error);
      const detail = String(error?.message || "");
      if (/current password|invalid login|invalid credentials/i.test(detail)) {
        message("The current password is incorrect.", true);
      } else {
        message(detail || "Unable to update the password. Please try again.", true);
      }
      submit.disabled = false;
      submit.textContent = originalText;
    }
  }

  function addAccountAction() {
    const panel = $("accountPanel");
    const logout = $("logoutBtn");
    if (!panel || !logout || $("changePasswordBtn")) return;

    const button = document.createElement("button");
    button.id = "changePasswordBtn";
    button.className = "account-password-btn";
    button.type = "button";
    button.textContent = "Change password";
    button.addEventListener("click", () => openPasswordModal("change"));
    panel.insertBefore(button, logout);
  }

  function bindPasswordUI() {
    const resetButton = $("resetPasswordBtn");
    if (resetButton) resetButton.onclick = requestPasswordReset;

    $("passwordSecurityForm")?.addEventListener("submit", submitPasswordChange);
    $("passwordModalClose")?.addEventListener("click", closePasswordModal);
    $("passwordCancelBtn")?.addEventListener("click", closePasswordModal);
    $("passwordSecurityModal")?.addEventListener("click", (event) => {
      if (event.target === event.currentTarget) closePasswordModal();
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") closePasswordModal();
    });

    addAccountAction();

    const recoveryRequested = new URLSearchParams(location.search).get("password-recovery") === "1";

    if (window.MentCloud?.onAuthStateChange) {
      authSubscription = window.MentCloud.onAuthStateChange((event) => {
        if (event === "PASSWORD_RECOVERY") openPasswordModal("recovery");
      });
    }

    if (recoveryRequested) {
      setTimeout(async () => {
        if (recoveryMode) return;
        try {
          if (await window.MentCloud?.hasAuthSession?.()) {
            openPasswordModal("recovery");
            return;
          }
        } catch (error) {
          console.error("Unable to validate the recovery session:", error);
        }

        const cleanUrl = location.origin + location.pathname;
        history.replaceState({}, document.title, cleanUrl);
        const status = $("loginError");
        if (status) status.textContent = "This recovery link is invalid or expired. Request a new one.";
      }, 600);
    }
  }

  window.addEventListener("pagehide", () => {
    authSubscription?.unsubscribe?.();
  }, { once: true });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bindPasswordUI);
  } else {
    bindPasswordUI();
  }
})();
