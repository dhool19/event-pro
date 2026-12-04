import { useState, useEffect, useRef } from "react";
import SignupDialog from "./components/SignupDialog";
import PublicEvents from "./components/PublicEvents";
import EventDetails from "./components/EventDetails";
import MyTickets from "./components/MyTickets";
import OrganizerDashboard from "./components/OrganizerDashboard";
import "./App.css";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function App() {
  const [session, setSession] = useState(null);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [showSignup, setShowSignup] = useState(false);
  const [signupMessage, setSignupMessage] = useState("");
  const [selectedEventId, setSelectedEventId] = useState(null);
  const [page, setPage] = useState("events");

  const signInDialogRef = useRef(null);

  function openSignin() {
    setError("");
    const dialog = signInDialogRef.current;
    if (dialog && !dialog.open) {
      dialog.showModal();
    }
  }

  const canManageEvents =
    session?.user.role === "organizer" || session?.user.role === "admin";

  useEffect(() => {
    async function restoreSession() {
      const storedToken = localStorage.getItem("eventpro_token");

      if (!storedToken) {
        setCheckingAuth(false);
        return;
      }

      try {
        const profileResponse = await fetch(`${API_BASE_URL}/auth/me`, {
          headers: { Authorization: `Bearer ${storedToken}` },
        });

        if (profileResponse.ok) {
          const user = await profileResponse.json();
          setSession({ accessToken: storedToken, user });
        } else {
          localStorage.removeItem("eventpro_token");
        }
      } catch {
        localStorage.removeItem("eventpro_token");
      } finally {
        setCheckingAuth(false);
      }
    }

    restoreSession();
  }, []);

  async function handleLogin(event) {
    event.preventDefault();

    const formData = new FormData(event.currentTarget);
    setError("");
    setSubmitting(true);

    try {
      const loginResponse = await fetch(`${API_BASE_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: formData.get("email"),
          password: formData.get("password"),
        }),
      });

      if (loginResponse.status === 401) {
        setError("Invalid Email or Password");
        return;
      }

      if (!loginResponse.ok) {
        setError("Login failed. Check your details and try again.");
        return;
      }

      const { access_token: accessToken } = await loginResponse.json();
      localStorage.setItem("eventpro_token", accessToken);

      const profileResponse = await fetch(`${API_BASE_URL}/auth/me`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      if (!profileResponse.ok) {
        setError("Could not load your profile. Please try again!");
        localStorage.removeItem("eventpro_token");
        return;
      }

      const user = await profileResponse.json();

      signInDialogRef.current?.close();

      setSession({ accessToken, user });
    } catch {
      setError("Could not connect to EventPro. Check backend.");
    } finally {
      setSubmitting(false);
    }
  }

  function openEvents() {
    setSelectedEventId(null);
    setPage("events");
  }

  function openSignup() {
    setSignupMessage("");
    setShowSignup(true);
  }

  function handleLogout() {
    localStorage.removeItem("eventpro_token");
    setSession(null);
    openEvents();
  }

  if (checkingAuth) {
    return (
      <main className="eventpro">
        <p role="status">Loading EventPro…</p>
      </main>
    );
  }

  return (
    <div className="eventpro">
      <header className="eventpro-header">
        <div className="header-inner">
          <button className="brand" type="button" onClick={openEvents} aria-label="EventPro home">
            <img className="brand-logo" src={`${import.meta.env.BASE_URL}event-pro-logo.jpeg`} alt="" width={56} height={56} />
            <span>Event<strong>Pro</strong></span>
          </button>

          <nav className="primary-nav" aria-label="Main navigation">
            <button
              type="button"
              aria-current={page === "events" ? "page" : undefined}
              onClick={openEvents}
            >
              Browse events
            </button>

            {session && (
              <button
                type="button"
                aria-current={page === "tickets" ? "page" : undefined}
                onClick={() => setPage("tickets")}
              >
                My tickets
              </button>
            )}

            {canManageEvents && (
              <button
                type="button"
                aria-current={page === "organizer" ? "page" : undefined}
                onClick={() => setPage("organizer")}
              >
                Organizer dashboard
              </button>
            )}
          </nav>

          <div className="header-account">
            {session ? (
              <>
                <span className="account-name capitalize">{session.user.first_name}</span>
                <button type="button" onClick={handleLogout}>Sign out</button>
              </>
            ) : (
              <>
                <button className="header-signin" type="button" onClick={openSignin}>
                  Sign in
                </button>
                <button className="header-cta" type="button" onClick={openSignup}>
                  Create account
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="page-shell">
        {page === "events" && selectedEventId === null && (
          <section className="event-hero" aria-labelledby="hero-heading">
            <div className="hero-copy">
              <h1 id="hero-heading">Find your next<br />event.</h1>
              <p>Explore upcoming events and book your tickets.</p>
            </div>
            <div className="hero-art" aria-hidden="true">
              <i /><i /><i />
            </div>
          </section>
        )}

        <div className="eventpro-layout">
          <div className="events-panel">
            {page === "organizer" && canManageEvents ? (
              <OrganizerDashboard
                accessToken={session.accessToken}
                onBack={openEvents}
              />
            ) : session && page === "tickets" ? (
              <MyTickets
                accessToken={session.accessToken}
                buyerName={[session.user.first_name, session.user.last_name]
                  .filter(Boolean)
                  .join(" ")}
                onBack={openEvents}
              />
            ) : selectedEventId === null ? (
              <PublicEvents onSelectEvent={setSelectedEventId} />
            ) : (
              <EventDetails
                key={selectedEventId}
                eventId={selectedEventId}
                accessToken={session?.accessToken}
                buyerName={[session?.user.first_name, session?.user.last_name]
                  .filter(Boolean)
                  .join(" ")}
                onBack={() => setSelectedEventId(null)}
              />
            )}
          </div>
        </div>
      </main>

      {!session && (
        <dialog
          ref={signInDialogRef}
          className="signup-dialog signin-dialog"
          aria-labelledby="signin-heading"
        >
          <button
            type="button"
            className="signup-dialog-close"
            aria-label="Close sign-in"
            onClick={() => signInDialogRef.current?.close()}
          >
            ×
          </button>

          <h2 id="signin-heading">Sign in</h2>

          <form onSubmit={handleLogin}>
            {signupMessage && <p role="status">{signupMessage}</p>}

            <div>
              <label htmlFor="email">Email</label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                autoFocus
                required
              />
            </div>

            <div>
              <label htmlFor="password">Password</label>
              <input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
              />
            </div>

            {error && <p role="alert">{error}</p>}

            <button type="submit" disabled={submitting}>
              {submitting ? "Signing in…" : "Sign in"}
            </button>
          </form>
        </dialog>
      )}

      {!session && showSignup && (
        <SignupDialog
          onDismiss={() => setShowSignup(false)}
          onRegistered={() => {
            setShowSignup(false);
            setSignupMessage("Account created. You can now sign in.");
          }}
        />
      )}
    </div>
  );
}