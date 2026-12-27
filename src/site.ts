export const site = {
  url: 'https://deh.li',
  title: 'C.P. Dehli',
  tagline: 'C.P. Dehli’s personal website.',
  author: 'C.P. Dehli',
  accounts: [
    { name: 'GitHub', url: 'https://github.com/dehli' },
    { name: 'LinkedIn', url: 'https://linkedin.com/in/dehli' },
    { name: 'X', url: 'https://x.com/cpdehli' },
  ],
};

/**
 * 'placeholder' shows a sign-up form that is switched off and says so.
 * 'live' posts the address to `action` (Buttondown, Kit and Mailchimp all accept a plain form post).
 * 'off' leaves the sign-up out.
 */
export const newsletter: { mode: 'placeholder' | 'live' | 'off'; action: string; field: string } = {
  mode: 'off',
  action: '',
  field: 'email',
};
