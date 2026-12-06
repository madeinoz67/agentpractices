// author: Stephen Eaton
export type ExitCode = 0 | 1 | 2 | 3;

/** Every expected failure is a CliError, so the entry point renders it and exits with its code. */
export class CliError extends Error {
  readonly kind: string;
  readonly exitCode: ExitCode;

  constructor(kind: string, message: string, exitCode: ExitCode) {
    super(message);
    this.name = kind;
    this.kind = kind;
    this.exitCode = exitCode;
  }
}

/** A caller mistake: exit 2 (BP-0001 rule 5); stderr distinguishes it from a stale lock. */
export class UsageError extends CliError {
  constructor(message: string) {
    super('usage', message, 2);
  }
}

/** A manifest or lock that cannot be used as written: exit 1. */
export class ConfigError extends CliError {
  constructor(message: string) {
    super('config', message, 1);
  }
}

/** The lock no longer represents the manifest or the catalogue: exit 2. */
export class StaleError extends CliError {
  constructor(message: string) {
    super('stale', message, 2);
  }
}

/** A hash or fetched byte does not match what the lock pins: exit 3. */
export class IntegrityError extends CliError {
  constructor(message: string) {
    super('integrity', message, 3);
  }
}

/** A network or origin failure: exit 1. */
export class NetworkError extends CliError {
  constructor(message: string) {
    super('network', message, 1);
  }
}

/** A local read or write failure: exit 1. */
export class IoError extends CliError {
  constructor(message: string) {
    super('io', message, 1);
  }
}
