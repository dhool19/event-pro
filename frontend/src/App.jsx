import { useState, useEffect } from "react";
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
  const [showMyTickets, setShowMyTickets] = useState(false);
  const [showOrganizerDashboard, setShowOrganizerDashboard] = useState(false);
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
        })
      })
      if (loginResponse.status == 401) {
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
      setSession({ accessToken, user });
    } catch {
      setError("Could not connect to EventPro. Check backend.")
    } finally {
      setSubmitting(false);
    }
  }

  function handleLogout() {
    localStorage.removeItem("eventpro_token");
    setSession(null);
  }

  if (checkingAuth) {
    return <main><p>Loading EventPro...</p></main>;
  }

  return (
    <main className="eventpro">
      <header className="eventpro-header">
        <h1>Event<span>Pro</span></h1>
      </header>
      {session && (
        <p className="eventpro-welcome">
          Welcome, <strong>{session.user.first_name}</strong>
        </p>
      )}

      <div className="eventpro-layout">
        <aside className="account-panel" aria-label="Your EventPro account">
          {session ? (
            <section>
              <button
                type="button"
                onClick={() => {
                  setShowMyTickets(true);
                  setShowOrganizerDashboard(false);
                }}
              >
                My Tickets
              </button>

              {canManageEvents && (
                <button
                  type="button"
                  onClick={() => {
                    setShowMyTickets(false);
                    setSelectedEventId(null);
                    setShowOrganizerDashboard(true);
                  }}
                >
                  Organizer Dashboard
                </button>
              )}

              <p>Account type: {session.user.role}</p>
              <button type="button" onClick={handleLogout}>Sign out</button>
            </section>
          ) : (
            <form onSubmit={handleLogin}>
              <div><label htmlFor="email">Email</label>
                <input id="email" name="email" type="email" autoComplete="email" required />
              </div>
              <div>
                <label htmlFor="password">Password</label>
                <input id="password" name="password" type="password" autoComplete="current-password" required />
              </div>
              <button type="submit" disabled={submitting}>
                {submitting ? "Signing in..." : "Sign in"}
              </button>
              {error && <p role="alert">{error}</p>}
              {signupMessage && <p role="status">{signupMessage}</p>}

              <button
                type="button"
                disabled={submitting}
                onClick={() => {
                  setSignupMessage("");
                  setShowSignup(true);
                }}
              >
                Create account
              </button>
            </form>
          )}
        </aside>
        <div className="events-panel">
          {showOrganizerDashboard && canManageEvents ? (
            <OrganizerDashboard
              accessToken={session.accessToken}
              onBack={() => setShowOrganizerDashboard(false)}
            />
          ) : session && showMyTickets ? (
            <MyTickets
              accessToken={session.accessToken}
              buyerName={[session.user.first_name, session.user.last_name]
                .filter(Boolean)
                .join(" ")}
              onBack={() => {
                setSelectedEventId(null);
                setShowMyTickets(false);
              }}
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

      {
        !session && showSignup && (
          <SignupDialog
            onDismiss={() => setShowSignup(false)}
            onRegistered={() => {
              setShowSignup(false);
              setSignupMessage("Account created. You can now sign in.");
            }}
          />
        )
      }
    </main >
  )
}