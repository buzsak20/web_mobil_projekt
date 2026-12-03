package hu.omegacode.meetingnotes

import android.content.ContentResolver
import android.content.Context
import android.content.Intent
import android.media.MediaExtractor
import android.media.MediaFormat
import android.net.Uri
import android.os.Build
import android.provider.OpenableColumns
import java.io.InputStream
import java.util.Locale

/** M01: only content URIs, provider metadata and bounded streams; no filesystem paths. */
data class SharedAudio(val uri: Uri, val name: String, val size: Long, val mime: String)

object SharedAudioHandler {
    const val MAX_BYTES = 100L * 1024 * 1024
    private val extensions = setOf("mp3", "wav", "ogg", "m4a", "mp4", "flac", "aac", "webm", "3gp")
    private val mimeExtensions = mapOf("audio/mpeg" to "mp3", "audio/mp3" to "mp3",
        "audio/wav" to "wav", "audio/x-wav" to "wav", "audio/mp4" to "m4a",
        "audio/x-m4a" to "m4a", "audio/ogg" to "ogg", "audio/flac" to "flac",
        "audio/aac" to "aac", "audio/webm" to "webm", "audio/3gpp" to "3gp")

    @Suppress("DEPRECATION")
    fun uriFrom(intent: Intent): Uri {
        require(intent.action == Intent.ACTION_SEND) { "Csak egyetlen megosztott hangfájl fogadható." }
        require(intent.type?.startsWith("audio/", ignoreCase = true) == true) { "A megosztott fájl nem hangfájl." }
        val uri = if (Build.VERSION.SDK_INT >= 33) intent.getParcelableExtra(Intent.EXTRA_STREAM, Uri::class.java)
            else intent.getParcelableExtra<Uri>(Intent.EXTRA_STREAM)
        val result = uri ?: intent.clipData?.takeIf { it.itemCount == 1 }?.getItemAt(0)?.uri
        require(result?.scheme == ContentResolver.SCHEME_CONTENT) { "Nincs olvasható megosztott hangfájl (content URI)." }
        return requireNotNull(result)
    }

    fun inspect(context: Context, uri: Uri, declaredMime: String): SharedAudio {
        require(uri.scheme == ContentResolver.SCHEME_CONTENT) { "Érvénytelen fájlazonosító." }
        val resolver = context.contentResolver
        val mime = (resolver.getType(uri) ?: declaredMime).lowercase(Locale.ROOT)
        require(mime.startsWith("audio/") && mime.none { it == '\r' || it == '\n' }) { "A megosztott fájl nem hangfájl." }
        var name: String? = null
        var size: Long? = null
        resolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE), null, null, null)?.use { cursor ->
            if (cursor.moveToFirst()) {
                val n = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
                val s = cursor.getColumnIndex(OpenableColumns.SIZE)
                if (n >= 0 && !cursor.isNull(n)) name = cursor.getString(n)
                if (s >= 0 && !cursor.isNull(s)) size = cursor.getLong(s).takeIf { it >= 0 }
            }
        }
        val ext = name?.substringAfterLast('.', "")?.lowercase(Locale.ROOT)
        val filename = if (name.isNullOrBlank() || ext.isNullOrBlank()) {
            (name?.takeIf { it.isNotBlank() } ?: "hang") + "." +
                (mimeExtensions[mime] ?: error("A hangformátum nem azonosítható."))
        } else requireNotNull(name)
        require(filename.substringAfterLast('.').lowercase(Locale.ROOT) in extensions) { "Nem támogatott hangformátum." }
        require(size == null || size!! in 1..MAX_BYTES) { "Üres vagy 100 MiB-nál nagyobb hangfájl." }
        // Unknown size: count the stream, never buffer the entire file in memory.
        val actualSize = size ?: open(resolver, uri).use { input ->
            val buffer = ByteArray(65536)
            var count = 0L
            while (true) {
                val n = input.read(buffer)
                if (n < 0) break
                count += n
                require(count <= MAX_BYTES) { "A hangfájl túl nagy." }
            }
            count
        }
        require(actualSize > 0) { "A hangfájl üres." }
        // A MIME or extension can be misleading. The Android media parser must find audio.
        val extractor = MediaExtractor()
        try {
            extractor.setDataSource(context, uri, null)
            require((0 until extractor.trackCount).any { i ->
                extractor.getTrackFormat(i).getString(MediaFormat.KEY_MIME)?.startsWith("audio/") == true
            }) { "A fájl nem tartalmaz felismerhető hangsávot." }
        } catch (e: SecurityException) { throw e }
        catch (e: Exception) { throw IllegalArgumentException("A hangfájl sérült vagy nem támogatott.", e) }
        finally { extractor.release() }
        return SharedAudio(uri, filename, actualSize, mime)
    }

    fun open(resolver: ContentResolver, uri: Uri): InputStream =
        resolver.openInputStream(uri) ?: error("A megosztott hangfájl nem olvasható.")
}
