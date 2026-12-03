package hu.omegacode.meetingnotes

import android.content.ContentValues
import android.content.Intent
import android.net.Uri
import android.provider.MediaStore
import android.view.View
import android.view.ViewGroup
import android.widget.Button
import android.widget.EditText
import android.widget.TextView
import androidx.test.core.app.ActivityScenario
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import okhttp3.mockwebserver.Dispatcher
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import okhttp3.mockwebserver.RecordedRequest
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.util.concurrent.atomic.AtomicInteger

@RunWith(AndroidJUnit4::class)
class M01ShareTest {
    private val context = ApplicationProvider.getApplicationContext<android.content.Context>()
    private val resolver get() = context.contentResolver

    private fun wav(): ByteArray {
        val samples=1600
        val b=ByteBuffer.allocate(44+samples*2).order(ByteOrder.LITTLE_ENDIAN)
        b.put("RIFF".toByteArray()).putInt(36+samples*2).put("WAVEfmt ".toByteArray())
        b.putInt(16).putShort(1).putShort(1).putInt(16000).putInt(32000).putShort(2).putShort(16)
        b.put("data".toByteArray()).putInt(samples*2)
        repeat(samples){b.putShort((if(it%80<40) 1200 else -1200).toShort())}
        return b.array()
    }
    private fun mp3(): ByteArray = android.util.Base64.decode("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", android.util.Base64.DEFAULT)

    private fun audio(bytes: ByteArray, extension: String = "wav", mime: String = "audio/wav"): Uri {
        val values=ContentValues().apply {
            put(MediaStore.Audio.Media.DISPLAY_NAME,"meetingnote-${System.nanoTime()}.$extension")
            put(MediaStore.Audio.Media.MIME_TYPE,mime)
            put(MediaStore.Audio.Media.RELATIVE_PATH,"Music/MeetingNotesTests")
            put(MediaStore.Audio.Media.IS_PENDING,1)
        }
        val uri=requireNotNull(resolver.insert(MediaStore.Audio.Media.EXTERNAL_CONTENT_URI,values))
        resolver.openOutputStream(uri)!!.use { it.write(bytes) }
        resolver.update(uri,ContentValues().apply { put(MediaStore.Audio.Media.IS_PENDING,0) },null,null)
        return uri
    }
    private fun share(uri: Uri,type: String="audio/wav")=Intent(context,MainActivity::class.java).apply{
        action=Intent.ACTION_SEND
        this.type=type
        putExtra(Intent.EXTRA_STREAM,uri)
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
    }
    private fun all(view: View): List<View> = listOf(view) + if(view is ViewGroup) (0 until view.childCount).flatMap { all(view.getChildAt(it)) } else emptyList()
    private fun waitText(scenario: ActivityScenario<MainActivity>, text: String) {
        repeat(100){
            var found=false
            scenario.onActivity{ a->found=all(a.window.decorView).filterIsInstance<TextView>().any { it.isShown && it.text.toString().contains(text) } }
            if(found)return
            Thread.sleep(100)
        }
        fail("Missing screen text: $text")
    }
    private fun click(scenario: ActivityScenario<MainActivity>, text: String){
        scenario.onActivity{ a->all(a.window.decorView).filterIsInstance<Button>().first{it.isShown&&it.text.toString()==text}.performClick() }
    }
    @Test fun metadataAndInvalidShares() {
        val uri=audio(wav())
        try {
            val parsed=SharedAudioHandler.uriFrom(share(uri))
            assertEquals(uri,parsed)
            val meta=SharedAudioHandler.inspect(context,uri,"audio/wav")
            assertEquals(wav().size.toLong(),meta.size)
            assertTrue(meta.name.endsWith(".wav"));assertTrue(meta.mime in setOf("audio/wav", "audio/x-wav"))
            assertTrue(runCatching{SharedAudioHandler.uriFrom(share(uri,"text/plain"))}.isFailure)
            assertTrue(runCatching{SharedAudioHandler.uriFrom(Intent(Intent.ACTION_SEND).setType("audio/wav"))}.isFailure)
            assertTrue(runCatching{ SharedAudioHandler.inspect(context,Uri.parse("content://invalid.provider/missing"),"audio/wav") }.isFailure)
        } finally {resolver.delete(uri,null,null)}
        val corrupt=audio("not audio".toByteArray())
        try {assertTrue(runCatching{SharedAudioHandler.inspect(context,corrupt,"audio/wav")}.isFailure)}
        finally {resolver.delete(corrupt,null,null)}
    }
    @Test fun previewCancelAndApprovedUpload() {
        val uri=audio(mp3(), "mp3", "audio/mpeg")
        val uploads=AtomicInteger()
        val server=MockWebServer()
        server.dispatcher=object: Dispatcher(){
            override fun dispatch(request: RecordedRequest): MockResponse {
                val path=request.path
                val body=when(path){
                    "/api/auth/csrf" -> """{"csrfToken":"test"}"""
                    "/api/auth/login" -> """{"email":"student@example.test"}"""
                    "/api/meetings" -> if(request.method=="POST"){
                        uploads.incrementAndGet()
                        assertTrue(request.body.readUtf8().contains("name=\"audio\""))
                        """{"id":"0123456789abcdef0123456789abcdef","status":"queued"}"""
                    }else "[]"
                    else -> """{"status":"queued","stage":"queued","progress":0}"""
                }
                return MockResponse().setResponseCode(if(path=="/api/meetings"&&request.method=="POST")202 else 200).setHeader("Content-Type","application/json").setBody(body)
            }
        }
        server.start()
        val baseUrl = server.url("/").toString().trimEnd('/')
        try {
            repeat(3){cycle->
                ActivityScenario.launch<MainActivity>(share(uri,"audio/mpeg")).use { scenario->
                    waitText(scenario,"Megosztott hangfájl várakozik")
                    // Login can happen while metadata is being checked; the share must survive it.
                    scenario.onActivity { a->
                        val fields=all(a.window.decorView).filterIsInstance<EditText>().filter{it.isShown}
                        fields[0].setText(baseUrl)
                        fields[1].setText("student@example.test");fields[2].setText("dummy-pass")
                    }
                    click(scenario,"Belépés")
                    waitText(scenario,"Feltöltés jóváhagyása")
                    waitText(scenario,"Típus: audio/")
                    assertEquals(0,uploads.get())
                    if(cycle<2){
                        if(cycle==0)scenario.onActivity { it.onBackPressed() } else click(scenario,"Mégse")
                        waitText(scenario,"Feldolgozott megbeszélések")
                        assertEquals(0,uploads.get())
                    }else{
                        click(scenario,"Feltöltés jóváhagyása")
                        waitText(scenario,"Állapot frissítése")
                        assertEquals(1,uploads.get())
                    }
                }
            }
        } finally {server.shutdown();resolver.delete(uri,null,null)}
    }

    @Test fun realBackendShare() {
        // Only opt in from the integration workflow; ordinary mock tests remain self-contained.
        org.junit.Assume.assumeTrue(
            androidx.test.platform.app.InstrumentationRegistry.getArguments().getString("class")?.contains("realBackendShare") == true
        )
        val baseUrl = "http://10.0.2.2:5200"
        val email = "one@example.test"
        val password = "IntegrationTest-2026!"
        val verifier = ApiClient(baseUrl)
        verifier.postJson("/auth/login", org.json.JSONObject().put("email",email).put("password",password))
        verifier.clearCsrf()
        fun ids(): Set<String> {
            val rows = verifier.get("/meetings").arr()
            return (0 until rows.length()).map { rows.getJSONObject(it).getString("id") }.toSet()
        }
        val before = ids()
        val bytes = mp3()
        val uri = audio(bytes,"mp3","audio/mpeg")
        try {
            repeat(3) { cycle ->
                ActivityScenario.launch<MainActivity>(share(uri,"audio/mpeg")).use { scenario ->
                    waitText(scenario,"Megosztott hangfájl várakozik")
                    scenario.onActivity { a ->
                        val fields=all(a.window.decorView).filterIsInstance<EditText>().filter{it.isShown}
                        fields[0].setText(baseUrl)
                        fields[1].setText(email); fields[2].setText(password)
                    }
                    click(scenario,"Belépés")
                    waitText(scenario,"Feltöltés jóváhagyása")
                    waitText(scenario,"Típus: audio/")
                    assertEquals(before,ids())
                    if (cycle < 2) {
                        if (cycle == 0) scenario.onActivity { it.onBackPressed() } else click(scenario,"Mégse")
                        waitText(scenario,"Feldolgozott megbeszélések")
                        assertEquals(before,ids())
                    } else {
                        scenario.onActivity { a ->
                            val views=all(a.window.decorView)
                            val fields=views.filterIsInstance<EditText>().filter{it.isShown}
                            fields[0].setText("M01 real shared MP3")
                            fields[1].setText("2026-12-03T09:00:00+01:00")
                            views.filterIsInstance<android.widget.CheckBox>().forEach { it.isChecked=false }
                        }
                        click(scenario,"Feltöltés jóváhagyása")
                        waitText(scenario,"Állapot frissítése")
                        val added = ids() - before
                        assertEquals(1,added.size)
                        val job = verifier.get("/meetings/"+added.single()).obj()
                        assertEquals("M01 real shared MP3",job.getString("title"))
                        assertEquals("2026-12-03T09:00:00+01:00",job.getString("started_at"))
                        assertEquals(bytes.size,job.getInt("bytes"))
                        assertTrue(job.getString("original_filename").endsWith(".mp3"))
                        assertTrue(job.getString("status") in setOf("queued","running","completed","failed"))
                    }
                }
            }
            println("PASS M01: real login, CSRF, no uploads on cancel, exactly one upload, actual OmegaAI stored bytes, title/date, real job status.")
        } finally { resolver.delete(uri,null,null) }
    }
}
