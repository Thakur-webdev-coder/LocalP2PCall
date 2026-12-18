package com.localp2pcall.localp2p

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.os.Build

class CallAudioController(context: Context) {
  private val appContext = context.applicationContext
  private val audioManager =
      appContext.getSystemService(Context.AUDIO_SERVICE) as AudioManager

  private var focusRequest: AudioFocusRequest? = null
  private var hasFocus = false
  private var previousMode: Int = AudioManager.MODE_NORMAL
  private var previousSpeaker: Boolean = false
  private var active = false

  fun startForCall(speakerOn: Boolean) {
    if (!active) {
      previousMode = audioManager.mode
      previousSpeaker = audioManager.isSpeakerphoneOn
      active = true
    }
    requestFocus()
    audioManager.mode = AudioManager.MODE_IN_COMMUNICATION
    setSpeakerphoneOn(speakerOn)
  }

  fun setSpeakerphoneOn(enabled: Boolean) {
    if (!active) {
      requestFocus()
      audioManager.mode = AudioManager.MODE_IN_COMMUNICATION
      active = true
    }
    @Suppress("DEPRECATION")
    audioManager.isSpeakerphoneOn = enabled
  }

  fun stop() {
    if (!active && !hasFocus) {
      return
    }
    @Suppress("DEPRECATION")
    audioManager.isSpeakerphoneOn = previousSpeaker
    audioManager.mode = previousMode
    abandonFocus()
    active = false
  }

  private fun requestFocus() {
    if (hasFocus) {
      return
    }
    val result =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
          val attrs =
              AudioAttributes.Builder()
                  .setUsage(AudioAttributes.USAGE_VOICE_COMMUNICATION)
                  .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                  .build()
          val request =
              AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT)
                  .setAudioAttributes(attrs)
                  .setOnAudioFocusChangeListener { /* keep call audio as-is */ }
                  .setAcceptsDelayedFocusGain(false)
                  .build()
          focusRequest = request
          audioManager.requestAudioFocus(request)
        } else {
          @Suppress("DEPRECATION")
          audioManager.requestAudioFocus(
              null,
              AudioManager.STREAM_VOICE_CALL,
              AudioManager.AUDIOFOCUS_GAIN_TRANSIENT,
          )
        }
    hasFocus = result == AudioManager.AUDIOFOCUS_REQUEST_GRANTED
  }

  private fun abandonFocus() {
    if (!hasFocus) {
      focusRequest = null
      return
    }
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      focusRequest?.let { audioManager.abandonAudioFocusRequest(it) }
    } else {
      @Suppress("DEPRECATION")
      audioManager.abandonAudioFocus(null)
    }
    focusRequest = null
    hasFocus = false
  }
}
