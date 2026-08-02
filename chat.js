(() => {
  const copy = {
    en: {
      roomsTitle: "Conversations",
      generalRoom: "General",
      generalHelp: "All Ment team members",
      privateNote: "Only active Ment accounts can access this chat.",
      teamChat: "Team Chat",
      chatSubtitle: "Talk with the team and keep decisions in one place.",
      connecting: "Connecting...",
      connected: "Live",
      offline: "Reconnecting...",
      loading: "Loading messages...",
      emptyTitle: "Start the conversation",
      emptyBody: "Send the first message to your Ment team.",
      messageLabel: "Message",
      messagePlaceholder: "Write a message...",
      sendHint: "Enter to send · Shift + Enter for a new line",
      send: "Send",
      sending: "Sending...",
      loadError: "Messages could not be loaded.",
      sendError: "Message could not be sent.",
      today: "Today",
      yesterday: "Yesterday"
    },
    ar: {
      roomsTitle: "المحادثات",
      generalRoom: "عام",
      generalHelp: "كل أعضاء فريق Ment",
      privateNote: "الحسابات النشطة في Ment فقط يمكنها دخول الشات.",
      teamChat: "شات الفريق",
      chatSubtitle: "تواصل مع الفريق واحتفظ بالقرارات في مكان واحد.",
      connecting: "جاري الاتصال...",
      connected: "متصل",
      offline: "إعادة الاتصال...",
      loading: "جاري تحميل الرسائل...",
      emptyTitle: "ابدأ المحادثة",
      emptyBody: "أرسل أول رسالة لفريق Ment.",
      messageLabel: "الرسالة",
      messagePlaceholder: "اكتب رسالة...",
      sendHint: "Enter للإرسال · Shift + Enter لسطر جديد",
      send: "إرسال",
      sending: "جاري الإرسال...",
      loadError: "تعذر تحميل الرسائل.",
      sendError: "تعذر إرسال الرسالة.",
      today: "اليوم",
      yesterday: "أمس"
    }
  };

  let messages = [];
  let channel = null;
  let loading = false;
  let initialized = false;

  const lang = () => (typeof currentLang !== "undefined" && currentLang === "ar" ? "ar" : "en");
  const t = key => copy[lang()][key] || copy.en[key] || key;
  const ownUserId = () => (typeof currentUser !== "undefined" ? String(currentUser?.id || "") : "");
  const clean = value => String(value || "").trim();

  function escape(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[char]);
  }

  function initials(name) {
    const parts = clean(name).split(/\s+/).filter(Boolean);
    return (parts.slice(0, 2).map(part => part[0]).join("") || "M").toUpperCase();
  }

  function formatTime(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    return new Intl.DateTimeFormat(lang() === "ar" ? "ar-EG" : "en-GB", {
      hour: "2-digit", minute: "2-digit"
    }).format(date);
  }

  function dateKey(value) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "" : date.toISOString().slice(0, 10);
  }

  function formatDay(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    const today = new Date();
    const yesterday = new Date();
    yesterday.setDate(today.getDate() - 1);
    if (date.toDateString() === today.toDateString()) return t("today");
    if (date.toDateString() === yesterday.toDateString()) return t("yesterday");
    return new Intl.DateTimeFormat(lang() === "ar" ? "ar-EG" : "en-GB", {
      day: "numeric", month: "short", year: date.getFullYear() === today.getFullYear() ? undefined : "numeric"
    }).format(date);
  }

  function setConnection(status) {
    const host = document.getElementById("chatConnectionStatus");
    if (!host) return;
    const connected = status === "SUBSCRIBED";
    host.classList.toggle("connected", connected);
    const label = host.querySelector("b");
    if (label) label.textContent = connected ? t("connected") : status === "CHANNEL_ERROR" || status === "TIMED_OUT" ? t("offline") : t("connecting");
  }

  function applyLanguage() {
    document.querySelectorAll("#chat [data-chat-copy]").forEach(element => {
      element.textContent = t(element.dataset.chatCopy);
    });
    document.querySelectorAll("#chat [data-chat-placeholder]").forEach(element => {
      element.placeholder = t(element.dataset.chatPlaceholder);
    });
    renderMessages();
  }

  function scrollToLatest(smooth = false) {
    const host = document.getElementById("chatMessages");
    if (!host) return;
    host.scrollTo({ top: host.scrollHeight, behavior: smooth ? "smooth" : "auto" });
  }

  function renderMessages() {
    const host = document.getElementById("chatMessages");
    if (!host) return;
    if (loading) {
      host.innerHTML = `<div class="ment-chat-loading">${escape(t("loading"))}</div>`;
      return;
    }
    if (!messages.length) {
      host.innerHTML = `<div class="ment-chat-empty"><span aria-hidden="true">✦</span><h3>${escape(t("emptyTitle"))}</h3><p>${escape(t("emptyBody"))}</p></div>`;
      return;
    }

    let previousDay = "";
    host.innerHTML = messages.map(message => {
      const day = dateKey(message.created_at);
      const divider = day !== previousDay
        ? `<div class="ment-chat-day"><span>${escape(formatDay(message.created_at))}</span></div>`
        : "";
      previousDay = day;
      const own = String(message.sender_id || "") === ownUserId();
      const body = escape(message.body).replace(/\n/g, "<br>");
      return `${divider}<article class="ment-chat-message ${own ? "own" : ""}" data-message-id="${escape(message.id)}">
        <div class="ment-chat-avatar" aria-hidden="true">${escape(initials(message.sender_name))}</div>
        <div class="ment-chat-bubble">
          <div class="ment-chat-message-meta">
            <strong>${escape(message.sender_name || "Ment Team")}</strong>
            <time datetime="${escape(message.created_at)}">${escape(formatTime(message.created_at))}</time>
          </div>
          <p>${body}</p>
        </div>
      </article>`;
    }).join("");
  }

  function addMessage(message) {
    if (!message?.id || messages.some(item => String(item.id) === String(message.id))) return;
    messages = [...messages, message].sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
    renderMessages();
    scrollToLatest(true);
  }

  async function ensureSubscription() {
    if (channel || !window.MentCloud?.subscribeChatMessages) return;
    channel = window.MentCloud.subscribeChatMessages(addMessage, setConnection);
  }

  function bindComposer() {
    if (initialized) return;
    const input = document.getElementById("chatMessageInput");
    const count = document.getElementById("chatCharacterCount");
    if (!input) return;
    initialized = true;
    const updateCount = () => {
      if (count) count.textContent = `${input.value.length} / 2000`;
      input.style.height = "auto";
      input.style.height = `${Math.min(input.scrollHeight, 140)}px`;
    };
    input.addEventListener("input", updateCount);
    input.addEventListener("keydown", event => {
      if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        document.getElementById("chatComposer")?.requestSubmit();
      }
    });
    updateCount();
  }

  async function render() {
    applyLanguage();
    bindComposer();
    loading = true;
    renderMessages();
    try {
      messages = await window.MentCloud.loadChatMessages(100);
      loading = false;
      renderMessages();
      requestAnimationFrame(() => scrollToLatest(false));
      await ensureSubscription();
    } catch (error) {
      console.error("Unable to load chat:", error);
      loading = false;
      const host = document.getElementById("chatMessages");
      if (host) host.innerHTML = `<div class="ment-chat-error">${escape(t("loadError"))}</div>`;
      setConnection("CHANNEL_ERROR");
    }
  }

  async function send(event) {
    event?.preventDefault?.();
    const input = document.getElementById("chatMessageInput");
    const button = document.getElementById("chatSendButton");
    const body = clean(input?.value);
    if (!body || !input || !button) return false;
    input.disabled = true;
    button.disabled = true;
    const label = button.querySelector("[data-chat-copy]");
    if (label) label.textContent = t("sending");
    try {
      const message = await window.MentCloud.sendChatMessage(body);
      addMessage(message);
      input.value = "";
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.focus();
    } catch (error) {
      console.error("Unable to send chat message:", error);
      if (typeof showTaskMessage === "function") showTaskMessage(error.message || t("sendError"), true);
    } finally {
      input.disabled = false;
      button.disabled = false;
      if (label) label.textContent = t("send");
    }
    return false;
  }

  async function destroy() {
    if (channel && window.MentCloud?.unsubscribeChat) {
      try { await window.MentCloud.unsubscribeChat(channel); } catch (error) { console.warn(error); }
    }
    channel = null;
    messages = [];
    initialized = false;
  }

  window.MentChat = { render, send, destroy, applyLanguage };
})();
