#include <errno.h>
#include <limits.h>
#include <pwd.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/stat.h>
#include <time.h>
#include <unistd.h>

#ifndef NODE_PATH
#error "NODE_PATH must be defined"
#endif

#ifndef HOST_SCRIPT_PATH
#error "HOST_SCRIPT_PATH must be defined"
#endif

static void write_launcher_log(const char *event, const char *detail) {
  const char *home = getenv("HOME");
  if (home == NULL || home[0] == '\0') {
    struct passwd *user = getpwuid(getuid());
    if (user == NULL || user->pw_dir == NULL || user->pw_dir[0] == '\0') {
      return;
    }
    home = user->pw_dir;
  }

  char flag_file[PATH_MAX];
  snprintf(flag_file, sizeof(flag_file), "%s/Library/Application Support/IDE Trace/enable-native-host-logging", home);

  const char *log_env = getenv("IDE_TRACE_NATIVE_LOG");
  if (!((log_env != NULL && strcmp(log_env, "1") == 0) || access(flag_file, F_OK) == 0)) {
    return;
  }

  char directory[PATH_MAX];
  char file[PATH_MAX];
  snprintf(directory, sizeof(directory), "%s/Library/Logs/IDE Trace", home);
  snprintf(file, sizeof(file), "%s/native-host.log", directory);

  mkdir(directory, 0700);

  FILE *log = fopen(file, "a");
  if (log == NULL) {
    return;
  }

  time_t now = time(NULL);
  struct tm timestamp;
  gmtime_r(&now, &timestamp);

  char iso_time[32];
  strftime(iso_time, sizeof(iso_time), "%Y-%m-%dT%H:%M:%SZ", &timestamp);

  fprintf(
    log,
    "{\"at\":\"%s\",\"pid\":%d,\"event\":\"%s\"",
    iso_time,
    getpid(),
    event
  );

  if (detail != NULL && detail[0] != '\0') {
    fprintf(log, ",\"detail\":\"%s\"", detail);
  }

  fprintf(log, "}\n");
  fclose(log);
}

int main(void) {
  write_launcher_log("launcher-started", NULL);

  char *const args[] = {
    (char *)NODE_PATH,
    (char *)HOST_SCRIPT_PATH,
    NULL
  };

  execv(NODE_PATH, args);

  char detail[256];
  snprintf(detail, sizeof(detail), "execv failed: %s", strerror(errno));
  write_launcher_log("launcher-exec-failed", detail);
  return 127;
}
