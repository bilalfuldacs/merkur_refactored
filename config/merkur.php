<?php

return [
    'assets_path' => env(
        'MERKUR_ASSETS_PATH',
        dirname(base_path()).'/webserver_new/merkurflow-assets'
    ),
    // Encrypts stored Microsoft Authenticator secrets. Keep this value private and unchanged.
    'mfa_encryption_key' => env('MFA_ENCRYPTION_KEY', ''),
];
