# TrackApi

All URIs are relative to *https://api.refvoy.com*

| Method | HTTP request | Description |
|------------- | ------------- | -------------|
| [**trackRecordClick**](TrackApi.md#trackrecordclick) | **POST** /v1/track/click | Record a referral click from the browser |
| [**trackRecordSignup**](TrackApi.md#trackrecordsignup) | **POST** /v1/track/signup | Bind a new signup to the referring affiliate from the browser |
| [**trackScript**](TrackApi.md#trackscript) | **GET** /v1/track/script.js | The browser tracking script |



## trackRecordClick

> TrackClickResponse trackRecordClick(trackClickRequest)

Record a referral click from the browser

Called by the tracking script. Authenticated with the product\&#39;s public key, and the request &#x60;Origin&#x60; must be the product\&#39;s site or one of its allowed origins.

### Example

```ts
import {
  Configuration,
  TrackApi,
} from '@refvoy/node';
import type { TrackRecordClickRequest } from '@refvoy/node';

async function example() {
  console.log("🚀 Testing @refvoy/node SDK...");
  const config = new Configuration({ 
    // To configure API key authorization: public-key
    apiKey: "YOUR API KEY",
  });
  const api = new TrackApi(config);

  const body = {
    // TrackClickRequest
    trackClickRequest: ...,
  } satisfies TrackRecordClickRequest;

  try {
    const data = await api.trackRecordClick(body);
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
| **trackClickRequest** | [TrackClickRequest](TrackClickRequest.md) |  | |

### Return type

[**TrackClickResponse**](TrackClickResponse.md)

### Authorization

[public-key](../README.md#public-key)

### HTTP request headers

- **Content-Type**: `application/json`
- **Accept**: `application/json`


### HTTP response details
| Status code | Description | Response headers |
|-------------|-------------|------------------|
| **200** | The click was recorded. |  -  |
| **400** | The request body failed validation. |  -  |
| **401** | Missing or unknown public key. |  -  |
| **403** | The request origin is not allowed for this product. |  -  |
| **404** | The slug does not belong to an active affiliate of this product. |  -  |
| **429** | Too many requests. Retry with backoff. |  -  |

[[Back to top]](#) [[Back to API list]](../README.md#api-endpoints) [[Back to Model list]](../README.md#models) [[Back to README]](../README.md)


## trackRecordSignup

> TrackSignupResponse trackRecordSignup(trackSignupRequest)

Bind a new signup to the referring affiliate from the browser

Called by &#x60;window.refvoy.signup(...)&#x60; right after a visitor creates an account. Returns &#x60;outcome: \&quot;ignored\&quot;&#x60; for visitors who were not referred.

### Example

```ts
import {
  Configuration,
  TrackApi,
} from '@refvoy/node';
import type { TrackRecordSignupRequest } from '@refvoy/node';

async function example() {
  console.log("🚀 Testing @refvoy/node SDK...");
  const config = new Configuration({ 
    // To configure API key authorization: public-key
    apiKey: "YOUR API KEY",
  });
  const api = new TrackApi(config);

  const body = {
    // TrackSignupRequest
    trackSignupRequest: ...,
  } satisfies TrackRecordSignupRequest;

  try {
    const data = await api.trackRecordSignup(body);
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
| **trackSignupRequest** | [TrackSignupRequest](TrackSignupRequest.md) |  | |

### Return type

[**TrackSignupResponse**](TrackSignupResponse.md)

### Authorization

[public-key](../README.md#public-key)

### HTTP request headers

- **Content-Type**: `application/json`
- **Accept**: `application/json`


### HTTP response details
| Status code | Description | Response headers |
|-------------|-------------|------------------|
| **200** | The signup was processed. Check &#x60;outcome&#x60;. |  -  |
| **400** | The request body failed validation. |  -  |
| **401** | Missing or unknown public key. |  -  |
| **403** | The request origin is not allowed for this product. |  -  |
| **429** | Too many requests. Retry with backoff. |  -  |

[[Back to top]](#) [[Back to API list]](../README.md#api-endpoints) [[Back to Model list]](../README.md#models) [[Back to README]](../README.md)


## trackScript

> string trackScript()

The browser tracking script

Load it on your site with a script element whose &#x60;src&#x60; is this URL and whose &#x60;data-refvoy&#x60; attribute is your public key (&#x60;pub_...&#x60;). It records referral clicks, sets the affiliate cookie and exposes &#x60;window.refvoy.signup(...)&#x60;.

### Example

```ts
import {
  Configuration,
  TrackApi,
} from '@refvoy/node';
import type { TrackScriptRequest } from '@refvoy/node';

async function example() {
  console.log("🚀 Testing @refvoy/node SDK...");
  const api = new TrackApi();

  try {
    const data = await api.trackScript();
    console.log(data);
  } catch (error) {
    console.error(error);
  }
}

// Run the test
example().catch(console.error);
```

### Parameters

This endpoint does not need any parameter.

### Return type

**string**

### Authorization

No authorization required

### HTTP request headers

- **Content-Type**: Not defined
- **Accept**: `application/javascript`


### HTTP response details
| Status code | Description | Response headers |
|-------------|-------------|------------------|
| **200** | The script. |  -  |

[[Back to top]](#) [[Back to API list]](../README.md#api-endpoints) [[Back to Model list]](../README.md#models) [[Back to README]](../README.md)

