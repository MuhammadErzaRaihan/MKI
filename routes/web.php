<?php

use App\Http\Controllers\CredentialController;
use App\Http\Controllers\MkiController;
use App\Http\Controllers\SpbeGatewayController;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\TsharkIngestController;
use Illuminate\Foundation\Http\Middleware\ValidateCsrfToken;
use Illuminate\Foundation\Http\Middleware\VerifyCsrfToken;

Route::get('/', [MkiController::class, 'index'])->name('dashboard');
Route::post('/gateway/login', [SpbeGatewayController::class, 'login'])->name('gateway.login');
Route::get('/login', [SpbeGatewayController::class, 'showLogin'])->name('gateway.login.form');
Route::post('/gateway/login', [SpbeGatewayController::class, 'login'])->name('gateway.login');
Route::prefix('api')->group(function () {
    Route::get('/credentials', [CredentialController::class, 'index']);
    Route::post('/credentials', [CredentialController::class, 'store']);
    Route::put('/credentials/{credential}', [CredentialController::class, 'update']);
    Route::delete('/credentials/{credential}', [CredentialController::class, 'destroy']);

    Route::get('/datalogs', [SpbeGatewayController::class, 'logs'])->name('api.datalogs');
    Route::post('/monitoring/telegram-summary', [SpbeGatewayController::class, 'sendTelegramMonitoringSummary']);
});
Route::post('/api/tshark/ingest', [TsharkIngestController::class, 'store'])
    ->withoutMiddleware([ValidateCsrfToken::class, VerifyCsrfToken::class]);

// Route::get('/', [MkiController::class, 'index'])->name('mki.dashboard');