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

  // Send the CSRF cookie as the X-CSRFToken header
  withXSRFToken: true,
  xsrfCookieName: "csrftoken",
  xsrfHeaderName: "X-CSRFToken",
});

export default api;
