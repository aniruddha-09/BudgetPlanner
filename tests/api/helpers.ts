const BASE_URL = process.env.TEST_BASE_URL || "http://127.0.0.1:3000";

export class ApiSession {
  private cookies = new Map<string, string>();

  cookieHeader() {
    return [...this.cookies.entries()].map(([key, value]) => `${key}=${value}`).join("; ");
  }

  private storeCookies(response: Response) {
    const cookies = response.headers.getSetCookie?.() ?? [];
    for (const cookie of cookies) {
      const [pair] = cookie.split(";");
      const separator = pair.indexOf("=");
      if (separator === -1) continue;
      this.cookies.set(pair.slice(0, separator), pair.slice(separator + 1));
    }
  }

  async request(path: string, init: RequestInit = {}) {
    const headers = new Headers(init.headers);
    const cookie = this.cookieHeader();
    if (cookie) headers.set("cookie", cookie);
    const response = await fetch(`${BASE_URL}${path}`, {
      ...init,
      headers,
      redirect: "manual",
    });
    this.storeCookies(response);
    return response;
  }

  async signup(name: string, email: string, password: string) {
    return this.request("/api/auth/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, password }),
    });
  }

  async login(email: string, password: string) {
    const csrfResponse = await this.request("/api/auth/csrf");
    const { csrfToken } = (await csrfResponse.json()) as { csrfToken: string };
    const body = new URLSearchParams({
      csrfToken,
      email,
      password,
      callbackUrl: `${BASE_URL}/dashboard`,
    });
    return this.request("/api/auth/callback/credentials", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    });
  }
}

export async function createSignedInUser(prefix: string) {
  const session = new ApiSession();
  const email = `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}@example.com`;
  const password = "Password@123";
  const signup = await session.signup(prefix, email, password);
  if (!signup.ok) {
    throw new Error(`Signup failed: ${signup.status} ${await signup.text()}`);
  }
  const login = await session.login(email, password);
  if (login.status !== 302 && login.status !== 200) {
    throw new Error(`Login failed: ${login.status}`);
  }
  const onboard = await session.request("/api/onboarding", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: prefix,
      currency: "INR",
      monthlyIncomeTarget: null,
      savingsGoalPercent: 20,
      pack: "personal",
    }),
  });
  if (!onboard.ok) {
    throw new Error(`Onboarding failed: ${onboard.status} ${await onboard.text()}`);
  }
  return { session, email, password };
}
