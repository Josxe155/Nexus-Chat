import type {Auth, MultiFactorError, UserCredential} from 'firebase/auth';

export function validCode(value: string) {
  return /^[0-9]{6}$/.test(value.trim());
}

// Keep the original credential flow intact until Firebase requests a second factor.
export async function withSecondFactor(auth: Auth, attempt: Promise<UserCredential>): Promise<UserCredential> {
  try {
    return await attempt;
  } catch (error) {
    if ((error as MultiFactorError)?.code !== 'auth/multi-factor-auth-required') throw error;
    const sdk = await import('firebase/auth');
    const resolver = sdk.getMultiFactorResolver(auth, error as MultiFactorError);
    const generator = sdk.TotpMultiFactorGenerator;
    const factors = resolver.hints.filter(item => item.factorId === generator.FACTOR_ID);
    if (!factors.length) throw Error('Este segundo factor requiere otro método de acceso.');

    return new Promise<UserCredential>((resolve, reject) => {
      const dialog = document.createElement('dialog');
      dialog.className = 'nexus-otp';
      dialog.setAttribute('aria-labelledby', 'nexus-otp-title');
      dialog.innerHTML = `
        <style>
          dialog.nexus-otp {color-scheme:light dark;width:min(360px,92vw);margin:auto;padding:24px;border:none;
            border-radius:24px;background:Canvas;color:CanvasText;font:16px/1.45 system-ui;box-sizing:border-box}
          .nexus-otp::backdrop {background:#0009}
          .nexus-otp h2 {font:600 21px/1.3 system-ui;margin:0 0 12px}
          .nexus-otp :is(input,select) {width:100%;box-sizing:border-box;padding:12px;margin-top:12px;
            border:1px solid #82968d;border-radius:12px;font:inherit;background:Canvas;color:CanvasText}
          .nexus-otp input {text-align:center;letter-spacing:.3em;font-size:22px}
          .nexus-otp footer {display:flex;justify-content:end;gap:10px;margin-top:18px}
          .nexus-otp button {padding:12px 16px;border:none;border-radius:25px;color:inherit;background:transparent;font:inherit}
          .nexus-otp button[type=submit] {background:#25d366;color:#062516}
          .nexus-otp [role=alert] {margin-top:10px;font-size:14px}
        </style>
        <form>
          <h2 id="nexus-otp-title">Verificación en dos pasos</h2>
          <select aria-label="Aplicación autenticadora"></select>
          <label>Escribe el código de tu aplicación autenticadora.
            <input autofocus inputmode="numeric" autocomplete="one-time-code" required pattern="[0-9]{6}" maxlength="6" placeholder="000000">
          </label>
          <div role="alert"></div>
          <footer><button type="button">Cancelar</button><button type="submit">Verificar</button></footer>
        </form>`;
      const form = dialog.querySelector('form')!;
      const select = form.querySelector('select')!;
      const input = form.querySelector('input')!;
      const feedback = form.querySelector('[role=alert]')!;
      const cancel = form.querySelector('button')!;
      const submit = form.querySelector<HTMLButtonElement>('[type=submit]')!;
      factors.forEach((factor, index) => select.add(new Option(factor.displayName || 'Autenticador ' + (index + 1), factor.uid)));
      select.hidden = factors.length === 1;
      function close() {
        dialog.close();
        dialog.remove();
      }
      cancel.onclick = () => {
        if (submit.disabled) return;
        close();
        reject(Object.assign(Error('Verificación cancelada.'), {code:'auth/second-factor-cancelled'}));
      };
      dialog.oncancel = event => {
        event.preventDefault();
        cancel.click();
      };
      form.onsubmit = async event => {
        event.preventDefault();
        if (submit.disabled || !validCode(input.value)) return;
        submit.disabled = cancel.disabled = input.disabled = select.disabled = true;
        feedback.textContent = 'Verificando…';
        try {
          const assertion = generator.assertionForSignIn(select.value, input.value.trim());
          const result = await resolver.resolveSignIn(assertion);
          close();
          resolve(result);
        } catch (cause) {
          const code = (cause as Error & {code?: string}).code;
          if (code === 'auth/too-many-requests' || code === 'auth/session-expired') {
            close();
            reject(cause);
            return;
          }
          feedback.textContent = code === 'auth/network-request-failed'
            ? 'Comprueba la conexión y vuelve a intentarlo.'
            : 'Comprueba el código o prueba con el siguiente de tu aplicación.';
          submit.disabled = cancel.disabled = input.disabled = select.disabled = false;
          input.value = '';
          input.focus();
        }
      };
      document.body.append(dialog);
      dialog.showModal();
    });
  }
}
