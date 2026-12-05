# StudyMatch - ZAP scan of the frontend's production build

ZAP by [Checkmarx](https://checkmarx.com/).


## Summary of Alerts

| Risk Level | Number of Alerts |
| --- | --- |
| High | 0 |
| Medium | 0 |
| Low | 1 |
| Informational | 2 |




## Insights

| Level | Reason | Site | Description | Statistic |
| --- | --- | --- | --- | --- |
| Medium | Exceeded Low |  | Percentage of memory used | 91    |
| Low | Warning |  | ZAP warnings logged - see the zap.log file for details | 16    |
| Info | Informational |  | Percentage of network failures | 1 % |
| Info | Informational | http://host.docker.internal:4173 | Percentage of responses with status code 2xx | 100 % |
| Info | Informational | http://host.docker.internal:4173 | Percentage of endpoints with content type image/svg+xml | 16 % |
| Info | Informational | http://host.docker.internal:4173 | Percentage of endpoints with content type text/css | 16 % |
| Info | Informational | http://host.docker.internal:4173 | Percentage of endpoints with content type text/html | 33 % |
| Info | Informational | http://host.docker.internal:4173 | Percentage of endpoints with content type text/javascript | 33 % |
| Info | Informational | http://host.docker.internal:4173 | Percentage of endpoints with method GET | 100 % |
| Info | Informational | http://host.docker.internal:4173 | Count of total endpoints | 6    |







## Alerts

| Name | Risk Level | Number of Instances |
| --- | --- | --- |
| Timestamp Disclosure - Unix | Low | 1 |
| Information Disclosure - Suspicious Comments | Informational | 2 |
| Modern Web Application | Informational | 3 |




## Alert Detail



### [ Timestamp Disclosure - Unix ](https://www.zaproxy.org/docs/alerts/10096/)



##### Low (Low)

### Description

A timestamp was disclosed by the application/web server. - Unix

* URL: http://host.docker.internal:4173/assets/index-DAXmdiMX.js
  * Node Name: `http://host.docker.internal:4173/assets/index-DAXmdiMX.js`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `1831565813`
  * Other Info: `1831565813, which evaluates to: 2028-01-15 16:16:53.`


Instances: 1

### Solution

Manually confirm that the timestamp data is not sensitive, and that the data cannot be aggregated to disclose exploitable patterns.

### Reference


* [ https://cwe.mitre.org/data/definitions/200.html ](https://cwe.mitre.org/data/definitions/200.html)


#### CWE Id: [ 497 ](https://cwe.mitre.org/data/definitions/497.html)


#### WASC Id: 13

#### Source ID: 3

### [ Information Disclosure - Suspicious Comments ](https://www.zaproxy.org/docs/alerts/10027/)



##### Informational (Medium)

### Description

The response appears to contain suspicious comments which may help an attacker.

* URL: http://host.docker.internal:4173/assets/index-DAXmdiMX.js
  * Node Name: `http://host.docker.internal:4173/assets/index-DAXmdiMX.js`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `StudyRoom`},allDay:`Todo o dia`,allDayThisWe`
  * Other Info: `The following pattern was used: \bTODO\b and was detected in likely comment: "//${window.location.host}/api/ws`}var Up={draft:``,messages:[]},Wp=new Map,Gp=new Set,Kp=0;function qp(e){return Gp.add(e),()=>{", see evidence field for the suspicious comment/snippet.`
* URL: http://host.docker.internal:4173/assets/index-DAXmdiMX.js
  * Node Name: `http://host.docker.internal:4173/assets/index-DAXmdiMX.js`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `in response to some user interaction or stat`
  * Other Info: `The following pattern was used: \bUSER\b and was detected in likely comment: "//,``).split(`/`);p=`/`+f.replace(/^\//,``).split(`/`).slice(e.length).join(`/`)}let h=n&&n.state.matches.length?n.state.matches", see evidence field for the suspicious comment/snippet.`


Instances: 2

### Solution

Remove all comments that return information that may help an attacker and fix any underlying problems they refer to.

### Reference



#### CWE Id: [ 615 ](https://cwe.mitre.org/data/definitions/615.html)


#### WASC Id: 13

#### Source ID: 3

### [ Modern Web Application ](https://www.zaproxy.org/docs/alerts/10109/)



##### Informational (Medium)

### Description

The application appears to be a modern web application. If you need to explore it automatically then the Client Spider may well be more effective than the standard one.

* URL: http://host.docker.internal:4173
  * Node Name: `http://host.docker.internal:4173`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `<script type="module" crossorigin src="/assets/index-DAXmdiMX.js"></script>`
  * Other Info: `No links have been found while there are scripts, which is an indication that this is a modern web application.`
* URL: http://host.docker.internal:4173/robots.txt
  * Node Name: `http://host.docker.internal:4173/robots.txt`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `<script type="module" crossorigin src="/assets/index-DAXmdiMX.js"></script>`
  * Other Info: `No links have been found while there are scripts, which is an indication that this is a modern web application.`
* URL: http://host.docker.internal:4173/sitemap.xml
  * Node Name: `http://host.docker.internal:4173/sitemap.xml`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `<script type="module" crossorigin src="/assets/index-DAXmdiMX.js"></script>`
  * Other Info: `No links have been found while there are scripts, which is an indication that this is a modern web application.`


Instances: 3

### Solution

This is an informational alert and so no changes are required.

### Reference




#### Source ID: 3


