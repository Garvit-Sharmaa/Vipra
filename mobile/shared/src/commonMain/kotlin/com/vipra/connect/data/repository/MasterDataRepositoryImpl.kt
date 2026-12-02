package com.vipra.connect.data.repository

import com.vipra.connect.core.model.Result
import com.vipra.connect.data.remote.dto.MasterDataResponse
import com.vipra.connect.data.remote.parseErrorBody
import com.vipra.connect.domain.model.MasterDataItem
import com.vipra.connect.domain.repository.AttributionRepository
import com.vipra.connect.domain.repository.MasterDataRepository
import io.ktor.client.*
import io.ktor.client.call.*
import io.ktor.client.request.*
import io.ktor.http.*

/**
 * Master data repository with in-memory cache per session.
 * Cache is warm for the lifetime of the app process — avoids repeated API calls
 * as the user pages through the multi-step registration form.
 */
class MasterDataRepositoryImpl(
    private val httpClient: HttpClient,
) : MasterDataRepository {

    private val cache = mutableMapOf<String, List<MasterDataItem>>()

    override suspend fun getMasterData(category: String): Result<List<MasterDataItem>> {
        cache[category]?.let { return Result.Success(it) }

        return safeApiCall {
            val response = httpClient.get("master-data/$category")
            when (response.status) {
                HttpStatusCode.OK -> {
                    val dto: MasterDataResponse = response.body()
                    val items = dto.items.map { MasterDataItem(it.id, it.name, it.parentId) }
                    cache[category] = items
                    Result.Success(items)
                }
                else -> errorFromResponse(response.status.value, response.parseErrorBody())
            }
        }
    }

    fun invalidateCache() = cache.clear()
}

class AttributionRepositoryImpl(
    private val httpClient: HttpClient,
) : AttributionRepository {

    override suspend fun resolveAttribution(campaignCode: String, source: String?): Result<Unit> =
        safeApiCall {
            val response = httpClient.post("registration-attribution") {
                setBody(buildMap {
                    put("campaignCode", campaignCode)
                    source?.let { put("source", it) }
                })
            }
            when {
                response.status.isSuccess() -> Result.Success(Unit)
                else -> errorFromResponse(response.status.value, response.parseErrorBody())
            }
        }
}
