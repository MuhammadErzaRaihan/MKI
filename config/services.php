<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Resend, Postmark, AWS, and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

    'telegram' => [
        'bot_token' => env('TELEGRAM_BOT_TOKEN'),
        'chat_id' => env('TELEGRAM_CHAT_ID'),
    ],

    'spbe' => [
        'office_cidrs' => array_filter(array_map('trim', explode(',', env(
            'SPBE_OFFICE_CIDRS',
            '127.0.0.1/32,::1/128,192.168.0.0/16,10.0.0.0/8'
        )))),
        'instansi_cidrs' => [
            'Diskominfo' => ['192.168.10.0/24', '127.0.0.1/32', '::1/128'],
            'BPKAD' => ['10.10.10.10/32'],
            'Dinas Pemasaran' => ['10.10.20.0/24'],
        ],
    ],

    'tshark' => [
        'binary' => env('TSHARK_BINARY', 'tshark'),
        'interface' => env('TSHARK_INTERFACE', '\Device\NPF_Loopback'),
        'window_seconds' => (int) env('TSHARK_WINDOW_SECONDS', 5),
        'pps_threshold' => (int) env('TSHARK_PPS_THRESHOLD', 300),
        'port_scan_threshold' => (int) env('TSHARK_PORT_SCAN_THRESHOLD', 15),
    ],
    

];
