// import axios from "axios";

// const rawBaseURL =
//   process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:8000/api/v1";

// const baseURL = rawBaseURL.replace(/\/+$/, "");

// const api = axios.create({
//   baseURL,

//   headers: {
//     Accept: "application/json",
//     "Content-Type": "application/json",
//   },

//   timeout: 60000,

//   // Send cookies with cross-origin requests
//   withCredentials: true,

//   // Send the CSRF cookie as the X-CSRFToken header
//   withXSRFToken: true,
//   xsrfCookieName: "csrftoken",
//   xsrfHeaderName: "X-CSRFToken",
// });

// export default api;

import axios from "axios";

const rawBaseURL =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:8000/api/v1";

const baseURL = rawBaseURL.replace(/\/+$/, "");

const api = axios.create({
  baseURL,

  headers: {
    Accept: "application/json",
    "Content-Type": "application/json",
  },

  timeout: 60000,

  // Send cookies with cross-origin requests
  withCredentials: true,
});

// Store the CSRF token in memory.
let csrfToken: string | null = null;

// Initialize CSRF token from Django.
export async function initializeCsrf() {
  const res = await api.get("/auth/csrf/");

  const token = res.data.csrfToken;

  if (!token) {
    throw new Error("Django did not return a CSRF token.");
  }

  csrfToken = token;

  return csrfToken;
}

// Automatically attach CSRF token to unsafe requests.
api.interceptors.request.use((config) => {
  const method = config.method?.toLowerCase();

  const unsafeMethods = ["post", "put", "patch", "delete"];

  if (method && unsafeMethods.includes(method) && csrfToken) {
    config.headers.set("X-CSRFToken", csrfToken);
  }

  return config;
});

export default api;
