import apiClient from "./client";

export async function getAnnouncements(token, signal) {
  return apiClient("/announcements", { token, signal });
}

export async function getManagedAnnouncements(token, signal) {
  return apiClient("/announcements/admin", { token, signal });
}

export async function saveAnnouncement(token, id, data) {
  return apiClient(id ? `/announcements/${id}` : "/announcements", {
    method: id ? "PATCH" : "POST", token, body: data,
  });
}

export async function deleteAnnouncement(token, id) {
  return apiClient(`/announcements/${id}`, { method: "DELETE", token });
}
