# IngestApi

All URIs are relative to *https://api.refvoy.com*

| Method | HTTP request | Description |
|------------- | ------------- | -------------|
| [**ingestRecordClick**](IngestApi.md#ingestrecordclick) | **POST** /v1/clicks | Record a referral-link click |
| [**ingestRecordEvent**](IngestApi.md#ingestrecordevent) | **POST** /v1/events | Record a lead, sale or refund |



## ingestRecordClick

> ClickResponse ingestRecordClick(clickRequest)

Record a referral-link click

Call from your server (for example in middleware) when a visitor opens a referral link such as &#x60;https://example.com/jane&#x60;. Redirect the visitor to &#x60;destination&#x60; and store &#x60;slug.clickId&#x60; in the cookie named &#x60;cookieName&#x60; for &#x60;cookieDays&#x60; days.

### Example

```ts
import {
  Configuration,
  IngestApi,
} from '@refvoy/node';
import type { IngestRecordClickRequest } from '@refvoy/node';

async function example() {
  console.log("🚀 Testing @refvoy/node SDK...");
  const config = new Configuration({ 
    // Configure HTTP bearer authorization: api-key
    accessToken: "YOUR BEARER TOKEN",
  });
  const api = new IngestApi(config);

  const body = {
    // ClickRequest
    clickRequest: ...,
  } satisfies IngestRecordClickRequest;

  try {
    const data = await api.ingestRecordClick(body);
    console.log(data);
  } catch (error) {
    console.error(error);
  }
}

// Run the test
example().catch(console.error);
```

### Parameters


| Name | Type | Description  | Notes |
|------------- | ------------- | ------------- | -------------|
| **clickRequest** | [ClickRequest](ClickRequest.md) |  | |

### Return type

[**ClickResponse**](ClickResponse.md)

### Authorization

[api-key](../README.md#api-key)

### HTTP request headers

- **Content-Type**: `application/json`
- **Accept**: `application/json`


### HTTP response details
| Status code | Description | Response headers |
|-------------|-------------|------------------|
| **200** | The click was recorded. |  -  |
| **400** | The request body failed validation. |  -  |
| **401** | Missing or invalid API key. |  -  |
| **404** | The slug does not belong to an active affiliate of this product. |  -  |
| **429** | Too many requests. Retry with backoff. |  -  |

[[Back to top]](#) [[Back to API list]](../README.md#api-endpoints) [[Back to Model list]](../README.md#models) [[Back to README]](../README.md)


## ingestRecordEvent

> EventResponse ingestRecordEvent(eventRequest)

Record a lead, sale or refund

Call from your server when a referred visitor signs up (&#x60;lead&#x60;), pays (&#x60;sale&#x60;) or is refunded (&#x60;refund&#x60;). Events are idempotent on &#x60;idempotencyKey&#x60;. An event that earns no commission returns &#x60;outcome: \&quot;ignored\&quot;&#x60; with a &#x60;reason&#x60;, not an error.

### Example

```ts
import {
  Configuration,
  IngestApi,
} from '@refvoy/node';
import type { IngestRecordEventRequest } from '@refvoy/node';

async function example() {
  console.log("🚀 Testing @refvoy/node SDK...");
  const config = new Configuration({ 
    // Configure HTTP bearer authorization: api-key
    accessToken: "YOUR BEARER TOKEN",
  });
  const api = new IngestApi(config);

  const body = {
    // EventRequest
    eventRequest: ...,
  } satisfies IngestRecordEventRequest;

  try {
    const data = await api.ingestRecordEvent(body);
    console.log(data);
  } catch (error) {
    console.error(error);
  }
}

// Run the test
example().catch(console.error);
```

### Parameters


| Name | Type | Description  | Notes |
|------------- | ------------- | ------------- | -------------|
| **eventRequest** | [EventRequest](EventRequest.md) |  | |

### Return type

[**EventResponse**](EventResponse.md)

### Authorization

[api-key](../README.md#api-key)

### HTTP request headers

- **Content-Type**: `application/json`
- **Accept**: `application/json`


### HTTP response details
| Status code | Description | Response headers |
|-------------|-------------|------------------|
| **200** | The event was processed. Check &#x60;outcome&#x60;. |  -  |
| **400** | The request body failed validation. |  -  |
| **401** | Missing or invalid API key. |  -  |
| **429** | Too many requests. Retry with backoff. |  -  |

[[Back to top]](#) [[Back to API list]](../README.md#api-endpoints) [[Back to Model list]](../README.md#models) [[Back to README]](../README.md)

