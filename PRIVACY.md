# IDE Trace Privacy

IDE Trace is a local development tool. It does not collect, sell, transmit, or share user data.

## What The Extension Reads

The extension reads `data-ide-trace-*` attributes from pages where the content script is allowed to run. The default Chrome manifest limits this to local development pages:

- `http://localhost/*`
- `https://localhost/*`
- `http://127.0.0.1/*`
- `https://127.0.0.1/*`

Those attributes can contain local source file paths, line numbers, and column numbers from your development machine.

## What Stays Local

Source paths and editor URLs stay on the local machine. The extension sends them only to the registered native messaging host, which opens the local editor URL.

## Storage

The extension uses Chrome storage only for the editor URL template, such as:

```text
antigravity-ide://file/{encodedFile}:{line}:{column}
```

## Native Host Logging

Native host diagnostic logging is off by default. When enabled manually, logs are written locally to:

```text
~/Library/Logs/IDE Trace/native-host.log
```

Enable diagnostic logging by setting `IDE_TRACE_NATIVE_LOG=1` before running the native host, or by creating this local flag file:

```text
~/Library/Application Support/IDE Trace/enable-native-host-logging
```
