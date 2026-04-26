const API_BASE_URL = "http://127.0.0.1:8000";

async function request(path, body) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.detail || "Request failed.");
  }

  return data;
}

export function createJob(jd_text) {
  return request("/jobs", { text: jd_text });
}

export function runMatching(job_id) {
  return request("/matching/run", { job_id });
}
