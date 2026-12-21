package expo.modules.ezazinative

import android.os.Process
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.suspendCancellableCoroutine
import okhttp3.Call
import okhttp3.Callback
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.Response
import java.io.File
import java.io.IOException
import java.net.URI
import java.util.concurrent.TimeUnit
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException

/** The legacy client's waits (ApiClient.java:39-41). No total limit and no cookies, as there. */
private val client: OkHttpClient = OkHttpClient.Builder()
  .connectTimeout(600, TimeUnit.SECONDS)
  .readTimeout(600, TimeUnit.SECONDS)
  .writeTimeout(600, TimeUnit.SECONDS)
  .build()

class EzaziNativeModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("EzaziNative")

    AsyncFunction("downloadFile") Coroutine { url: String, fileUri: String, headers: Map<String, String> ->
      download(url, File(URI(fileUri)), headers)
    }

    // A cold start next, as after clearApplicationUserData (HomeActivity.java:2116).
    AsyncFunction<Unit>("endProcess") {
      appContext.currentActivity?.finishAndRemoveTask()
      Process.killProcess(Process.myPid())
    }.runOnQueue(Queues.MAIN)
  }
}

/** Streams the reply body to [target]. A non-2xx status or any I/O error rejects. */
private suspend fun download(url: String, target: File, headers: Map<String, String>) =
  suspendCancellableCoroutine<Unit> { continuation ->
    val builder = Request.Builder().url(url)
    headers.forEach { (name, value) -> builder.header(name, value) }
    val call = client.newCall(builder.build())
    continuation.invokeOnCancellation { call.cancel() }
    call.enqueue(object : Callback {
      override fun onFailure(call: Call, e: IOException) {
        continuation.resumeWithException(e)
      }

      override fun onResponse(call: Call, response: Response) {
        try {
          response.use { save(it, target) }
          continuation.resume(Unit)
        } catch (e: Exception) {
          continuation.resumeWithException(e)
        }
      }
    })
  }

private fun save(response: Response, target: File) {
  if (!response.isSuccessful) throw IOException("response has status: ${response.code}")
  val body = response.body ?: throw IOException("response has no body")
  body.byteStream().use { input -> target.outputStream().use { output -> input.copyTo(output) } }
}
