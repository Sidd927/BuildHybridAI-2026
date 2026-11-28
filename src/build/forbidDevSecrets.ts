import type { Plugin } from 'vite';

/**
 * Fails a production build if a dev-only App Check debug token (or the env object that would carry it)
 * ends up in any emitted file. A debug token in a public bundle lets anyone pass App Check for this
 * Firebase project; Firebase's docs say to keep it private and never ship it.
 */
export function forbidDevSecretsInBundle(debugToken: string | undefined): Plugin {
  const token = (debugToken ?? '').trim().replace(/^["']|["']$/g, '');
  const tokenIsSecret = token !== '' && !/^(?:true|false|0|1|off|on|no|yes|unset)$/i.test(token);
  return {
    name: 'shielddocket:forbid-dev-secrets-in-bundle',
    apply: 'build',
    generateBundle(_options, bundle) {
      for (const [fileName, output] of Object.entries(bundle)) {
        const text =
          output.type === 'chunk'
            ? output.code
            : typeof output.source === 'string'
              ? output.source
              : new TextDecoder().decode(output.source);
        if (/VITE_APPCHECK_DEBUG_TOKEN\s*:/.test(text)) {
          this.error(
            `${fileName} contains the env object with VITE_APPCHECK_DEBUG_TOKEN. Read env values with static ` +
              '`import.meta.env.VITE_*` properties (see src/lib/firebase.ts), never `import.meta.env[key]`.'
          );
        }
        if (tokenIsSecret && text.includes(token)) {
          this.error(
            `${fileName} contains the App Check debug token from your env file. Debug tokens must never ship ` +
              'in a production bundle. Remove it from the build or fix the code that inlines it.'
          );
        }
      }
    },
  };
}
