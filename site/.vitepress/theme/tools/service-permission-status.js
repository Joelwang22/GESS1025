export function servicePermissionStatus(result) {
  if (result?.status === "candidate") {
    return "Permission review complete. ACL evidence indicates a writable privileged-service candidate.";
  }
  if (result?.status === "uncertain") {
    return "Permission review complete. The supplied ACL evidence remains uncertain.";
  }
  return "Permission review complete. Write access was not indicated by the supplied ACL evidence.";
}
