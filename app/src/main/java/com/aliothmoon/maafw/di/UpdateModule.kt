package com.aliothmoon.maafw.di

import com.aliothmoon.maafw.update.OkHttpUpdateDownloader
import com.aliothmoon.maafw.update.UpdateService
import org.koin.dsl.module

val updateModule = module {
    // Releases are distributed as manually installed APKs.
    single { UpdateService(clients = emptyList()) }
    single { OkHttpUpdateDownloader(get()) }
}
