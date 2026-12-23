import { api } from '@/lib/api';
import { base64urlToBuffer, bufferToBase64url } from '@/contexts/AuthContext';

/** Browser prompt plus registration. Throws when it fails or the merchant closes the prompt. */
export async function createPasskey() {
  const { challenge_id, options } = await api.passkeyRegisterBegin();
  const o = options.publicKey;
  const credential = await navigator.credentials.create({
    publicKey: {
      challenge: base64urlToBuffer(o.challenge),
      rp: o.rp,
      user: { ...o.user, id: base64urlToBuffer(o.user.id) },
      pubKeyCredParams: o.pubKeyCredParams,
      timeout: o.timeout,
      attestation: o.attestation || 'none',
      excludeCredentials: (o.excludeCredentials || []).map(
        (c: { id: string; type: string; transports?: string[] }) => ({
          id: base64urlToBuffer(c.id),
          type: c.type,
          transports: c.transports,
        }),
      ),
      authenticatorSelection: o.authenticatorSelection,
    } as PublicKeyCredentialCreationOptions,
  }) as PublicKeyCredential | null;
  if (!credential) throw new Error('No passkey was created');

  const response = credential.response as AuthenticatorAttestationResponse;
  await api.passkeyRegisterComplete({
    challenge_id,
    credential: {
      id: credential.id,
      rawId: bufferToBase64url(credential.rawId),
      type: credential.type,
      response: {
        attestationObject: bufferToBase64url(response.attestationObject),
        clientDataJSON: bufferToBase64url(response.clientDataJSON),
      },
    },
  });
}
