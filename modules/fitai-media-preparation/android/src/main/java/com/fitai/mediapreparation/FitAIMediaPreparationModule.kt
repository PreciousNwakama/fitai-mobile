package com.fitai.mediapreparation

import android.media.MediaMetadataRetriever
import android.media.MediaExtractor
import android.media.MediaFormat
import android.net.Uri
import android.os.Handler
import android.os.Looper
import androidx.media3.common.MediaItem
import androidx.media3.common.MimeTypes
import androidx.media3.common.util.UnstableApi
import androidx.media3.effect.Presentation
import androidx.media3.transformer.*
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File

@UnstableApi
class FitAIMediaPreparationModule : Module() {
  private val main = Handler(Looper.getMainLooper())
  private data class Job(val transformer: Transformer,val promise: Promise,val output: File,var progress: Double=0.0)
  private val jobs=mutableMapOf<String,Job>()
  private val cancelled=mutableSetOf<String>()
  private fun context()=appContext.reactContext?.applicationContext ?: throw IllegalStateException("Context unavailable")
  private fun metadata(uri:String):Map<String,Any>{
    val reader=MediaMetadataRetriever()
    try{
      reader.setDataSource(context(),Uri.parse(uri))
      val rotation=(reader.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_ROTATION)?.toIntOrNull()?:0)%180
      val width=reader.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_WIDTH)?.toIntOrNull()?:0
      val height=reader.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_HEIGHT)?.toIntOrNull()?:0
      return mapOf("durationMs" to (reader.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)?.toDoubleOrNull()?:0.0),"width" to if(rotation==0)width else height,"height" to if(rotation==0)height else width,"hasAudio" to (reader.extractMetadata(MediaMetadataRetriever.METADATA_KEY_HAS_AUDIO)=="yes"))
    }finally{reader.release()}
  }
  private fun outputFile(uri:String):File{
    val file=File(Uri.parse(uri).path?:throw IllegalArgumentException("Invalid output"))
    val root=File(appContext.cacheDirectory,"peefit-prepared").canonicalFile
    require(file.canonicalFile.parentFile==root&&file.extension=="mp4") {"Invalid output directory"}
    root.mkdirs();return file
  }
  private fun verifyCodecs(file:File){
    val extractor=MediaExtractor()
    try{extractor.setDataSource(file.absolutePath);var video=false
      for(index in 0 until extractor.trackCount){val mime=extractor.getTrackFormat(index).getString(MediaFormat.KEY_MIME)?:""
        if(mime.startsWith("video/")){require(mime=="video/avc");video=true}
        if(mime.startsWith("audio/"))require(mime=="audio/mp4a-latm")
      };require(video)
    }finally{extractor.release()}
  }
  private fun fail(id:String,code:String,error:Throwable?=null){
    val job=jobs.remove(id)?:return
    job.transformer.cancel();job.output.delete();job.promise.reject(code,"Video preparation did not complete",error)
  }
  private fun prepare(id:String,uri:String,output:String,bitrate:Int,startMs:Long?,endMs:Long?,promise:Promise){
      main.post {
        try{
          if(cancelled.remove(id)){promise.reject("MEDIA_CANCELLED","Preparation cancelled",null);return@post}
          require(!jobs.containsKey(id)) {"Duplicate preparation"}
          val file=outputFile(output);require(!file.exists()) {"Output exists"}
          val info=metadata(uri);val width=info["width"] as Int;val height=info["height"] as Int
          require(width>0&&height>0&&(info["durationMs"] as Double)>0){"Invalid video"}
          val scale=minOf(1.0,1280.0/maxOf(width,height),720.0/minOf(width,height))
          val targetWidth=maxOf(2,((width*scale).toInt()/2)*2);val targetHeight=maxOf(2,((height*scale).toInt()/2)*2)
          val delegate=DefaultEncoderFactory.Builder(context()).setRequestedVideoEncoderSettings(VideoEncoderSettings.Builder().setBitrate(bitrate).build()).setRequestedAudioEncoderSettings(AudioEncoderSettings.Builder().setBitrate(128000).build()).build()
          val encoder=object:Codec.EncoderFactory by delegate{
            override fun videoNeedsEncoding()=true
            override fun audioNeedsEncoding()=true
          }
          val transformer=Transformer.Builder(context()).setVideoMimeType(MimeTypes.VIDEO_H264).setAudioMimeType(MimeTypes.AUDIO_AAC).setEncoderFactory(encoder).addListener(object:Transformer.Listener{
            override fun onCompleted(composition:Composition,result:ExportResult){
              val job=jobs.remove(id)?:return
              try{verifyCodecs(file);val resultInfo=metadata(Uri.fromFile(file).toString());promise.resolve(resultInfo+mapOf("uri" to Uri.fromFile(file).toString()))}
              catch(error:Exception){job.output.delete();promise.reject("MEDIA_PREPARATION_FAILED","Invalid prepared video",error)}
            }
            override fun onError(composition:Composition,result:ExportResult,exception:ExportException){fail(id,"MEDIA_EXPORT_${exception.errorCode}",exception)}
          }).build()
          jobs[id]=Job(transformer,promise,file)
          val source=MediaItem.Builder().setUri(uri)
          if(startMs!=null&&endMs!=null){
            require(startMs>=0&&endMs>startMs&&endMs-startMs<=60000&&endMs<=(info["durationMs"] as Double).toLong()) {"Invalid clip range"}
            source.setClippingConfiguration(MediaItem.ClippingConfiguration.Builder().setStartPositionMs(startMs).setEndPositionMs(endMs).build())
          }
          val item=EditedMediaItem.Builder(source.build()).setEffects(Effects(emptyList(),listOf(Presentation.createForWidthAndHeight(targetWidth,targetHeight,Presentation.LAYOUT_SCALE_TO_FIT)))).build()
          transformer.start(item,file.absolutePath)
        }catch(error:Exception){if(jobs.containsKey(id))fail(id,"MEDIA_PREPARATION_FAILED",error)else promise.reject("MEDIA_PREPARATION_FAILED","Could not prepare video",error)}
      }
    }

  override fun definition()=ModuleDefinition {
    Name("FitAIMediaPreparation")
    AsyncFunction("metadataAsync"){uri:String->metadata(uri)}
    AsyncFunction("prepareAsync"){id:String,uri:String,output:String,bitrate:Int,promise:Promise->prepare(id,uri,output,bitrate,null,null,promise)}
    AsyncFunction("prepareClipAsync"){id:String,uri:String,output:String,bitrate:Int,startMs:Long,endMs:Long,promise:Promise->prepare(id,uri,output,bitrate,startMs,endMs,promise)}
    AsyncFunction("progressAsync"){id:String,promise:Promise-> main.post {
      val job=jobs[id];if(job==null){promise.resolve(0.0);return@post}
      val holder=ProgressHolder();if(job.transformer.getProgress(holder)==Transformer.PROGRESS_STATE_AVAILABLE)job.progress=holder.progress/100.0
      promise.resolve(job.progress)
    }}
    AsyncFunction("cancelAsync"){id:String,promise:Promise->main.post {if(jobs.containsKey(id))fail(id,"MEDIA_CANCELLED")else cancelled.add(id);promise.resolve(null)}}
    OnDestroy {main.post {jobs.keys.toList().forEach {fail(it,"MEDIA_CANCELLED")};cancelled.clear()}}
  }
}
