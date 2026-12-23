<?php
/**
 * Quote form handler for Hostinger (or any host with PHP mail()).
 * Receives the contact form and emails it to the company inbox.
 *
 * FROM must be a real mailbox on your own domain (created in hPanel → Emails),
 * otherwise Hostinger may refuse or junk the message.
 */

const MAIL_TO   = 'info@gpt-co.com';
const MAIL_FROM = 'info@gpt-co.com';
const SITE_NAME = 'Global Phoenix Trading website';

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');

function respond(int $status, bool $ok, string $message): void
{
    http_response_code($status);
    echo json_encode(['ok' => $ok, 'message' => $message]);
    exit;
}

function cut(string $value, int $max): string
{
    return function_exists('mb_substr') ? mb_substr($value, 0, $max, 'UTF-8') : substr($value, 0, $max);
}

/** Text field: trimmed, length-limited, control characters removed. */
function field(string $key, int $max, bool $multiline = false): string
{
    $value = isset($_POST[$key]) && is_string($_POST[$key]) ? trim($_POST[$key]) : '';
    $value = str_replace("\0", '', $value);
    $value = $multiline
        ? preg_replace('/[^\P{C}\n\t]/u', '', str_replace("\r\n", "\n", $value))
        : preg_replace('/[\p{C}]+/u', ' ', $value); // no line breaks: blocks header injection
    return cut((string) $value, $max);
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    respond(405, false, 'Method not allowed.');
}

// Spam trap: real visitors never see or fill this field.
if (!empty($_POST['website'])) {
    respond(200, true, 'Thank you.');
}

$name    = field('name', 100);
$email   = field('email', 150);
$phone   = field('phone', 40);
$company = field('company', 120);
$need    = field('need', 60);
$machine = field('machine', 120);
$details = field('details', 5000, true);

$needs = ['Drill rig parts', 'Heavy equipment parts', 'DTH drilling tools', 'Grease and lubricants', 'Other'];
if (!in_array($need, $needs, true)) {
    $need = 'Other';
}

if ($name === '' || $details === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
    respond(422, false, 'Please add your name, a valid email address and the parts you need.');
}

// Simple rate limit: at most 5 requests per address every 10 minutes.
$ip    = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
$store = rtrim(sys_get_temp_dir(), '/') . '/gp_quote_' . hash('sha256', $ip);
$now   = time();
$hits  = [];
if (is_file($store)) {
    foreach (explode(',', (string) @file_get_contents($store)) as $t) {
        if ((int) $t > $now - 600) {
            $hits[] = (int) $t;
        }
    }
}
if (count($hits) >= 5) {
    respond(429, false, 'Too many requests. Please try again in a few minutes.');
}
$hits[] = $now;
@file_put_contents($store, implode(',', $hits), LOCK_EX);

$subject = 'Quotation request: ' . $need . ' (' . $name . ')';
$lines = [
    'New quotation request from the ' . SITE_NAME,
    '',
    'Name:      ' . $name,
    'Email:     ' . $email,
    'Phone:     ' . ($phone !== '' ? $phone : '-'),
    'Company:   ' . ($company !== '' ? $company : '-'),
    'Needs:     ' . $need,
    'Machine:   ' . ($machine !== '' ? $machine : '-'),
    '',
    'Part numbers, quantities or details:',
    $details,
    '',
    '--',
    'Sent ' . gmdate('Y-m-d H:i') . ' UTC. Reply to this email to answer the customer.',
];
$body = implode("\r\n", $lines);

$replyName = preg_replace('/["<>\\\\]/', '', $name);
$encode = function (string $text): string {
    return '=?UTF-8?B?' . base64_encode($text) . '?=';
};
$headers = implode("\r\n", [
    'From: ' . $encode('Global Phoenix Website') . ' <' . MAIL_FROM . '>',
    'Reply-To: ' . $encode($replyName) . ' <' . $email . '>',
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: 8bit',
]);

$sent = @mail(MAIL_TO, $encode($subject), $body, $headers, '-f' . MAIL_FROM);

if (!$sent) {
    respond(500, false, 'We could not send your request just now. Please email ' . MAIL_TO . ' or call +971 56 381 2097.');
}

respond(200, true, 'Thank you. Your request has been sent and we will reply to ' . $email . ' soon.');
