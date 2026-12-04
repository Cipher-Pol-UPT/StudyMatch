# StudyMatch - ZAP scan without a login (high strength, low threshold)

ZAP by [Checkmarx](https://checkmarx.com/).


## Summary of Alerts

| Risk Level | Number of Alerts |
| --- | --- |
| High | 0 |
| Medium | 0 |
| Low | 2 |
| Informational | 7 |




## Insights

| Level | Reason | Site | Description | Statistic |
| --- | --- | --- | --- | --- |
| Medium | Exceeded High | http://localhost:8080 | Percentage of responses with status code 4xx | 99 % |
| Low | Warning |  | ZAP errors logged - see the zap.log file for details | 422    |
| Low | Warning |  | ZAP warnings logged - see the zap.log file for details | 34    |
| Info | Informational | http://localhost:8080 | Percentage of endpoints with content type application/json | 99 % |
| Info | Informational | http://localhost:8080 | Percentage of endpoints with method DELETE | 2 % |
| Info | Informational | http://localhost:8080 | Percentage of endpoints with method GET | 78 % |
| Info | Informational | http://localhost:8080 | Percentage of endpoints with method POST | 10 % |
| Info | Informational | http://localhost:8080 | Percentage of endpoints with method PUT | 8 % |
| Info | Informational | http://localhost:8080 | Count of total endpoints | 482    |







## Alerts

| Name | Risk Level | Number of Instances |
| --- | --- | --- |
| Cookie No HttpOnly Flag | Low | Systemic |
| Cookie without SameSite Attribute | Low | Systemic |
| .env Information Leak | Informational | 91 |
| .htaccess Information Leak | Informational | 91 |
| Authentication Request Identified | Informational | 2 |
| ELMAH Information Leak | Informational | 1 |
| Hidden File Found | Informational | 50 |
| Session Management Response Identified | Informational | 201 |
| Trace.axd Information Leak | Informational | 91 |




## Alert Detail



### [ Cookie No HttpOnly Flag ](https://www.zaproxy.org/docs/alerts/10010/)



##### Low (Medium)

### Description

A cookie has been set without the HttpOnly flag, which means that the cookie can be accessed by JavaScript. If a malicious script can be run on this page then the cookie will be accessible and can be transmitted to another site. If this is a session cookie then session hijacking may be possible.

* URL: http://localhost:8080/teachers/me/unavailability
  * Node Name: `http://localhost:8080/teachers/me/unavailability`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `Set-Cookie: XSRF-TOKEN`
  * Other Info: ``
* URL: http://localhost:8080/users/me/home
  * Node Name: `http://localhost:8080/users/me/home`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `Set-Cookie: XSRF-TOKEN`
  * Other Info: ``
* URL: http://localhost:8080/users/10/block
  * Node Name: `http://localhost:8080/users/10/block ()({reason})`
  * Method: `PUT`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `Set-Cookie: XSRF-TOKEN`
  * Other Info: ``
* URL: http://localhost:8080/users/10/unblock
  * Node Name: `http://localhost:8080/users/10/unblock`
  * Method: `PUT`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `Set-Cookie: XSRF-TOKEN`
  * Other Info: ``
* URL: http://localhost:8080/users/me/preferences/notifications/GRADES
  * Node Name: `http://localhost:8080/users/me/preferences/notifications/GRADES ()({on})`
  * Method: `PUT`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `Set-Cookie: XSRF-TOKEN`
  * Other Info: ``

Instances: Systemic


### Solution

Ensure that the HttpOnly flag is set for all cookies.

### Reference


* [ https://community.owasp.org/HttpOnly ](https://community.owasp.org/HttpOnly)


#### CWE Id: [ 1004 ](https://cwe.mitre.org/data/definitions/1004.html)


#### WASC Id: 13

#### Source ID: 3

### [ Cookie without SameSite Attribute ](https://www.zaproxy.org/docs/alerts/10054/)



##### Low (Medium)

### Description

A cookie has been set without the SameSite attribute, which means that the cookie can be sent as a result of a 'cross-site' request. The SameSite attribute is an effective counter measure to cross-site request forgery, cross-site script inclusion, and timing attacks.

* URL: http://localhost:8080/teachers/me/unavailability
  * Node Name: `http://localhost:8080/teachers/me/unavailability`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `Set-Cookie: XSRF-TOKEN`
  * Other Info: ``
* URL: http://localhost:8080/users/me/home
  * Node Name: `http://localhost:8080/users/me/home`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `Set-Cookie: XSRF-TOKEN`
  * Other Info: ``
* URL: http://localhost:8080/users/10/block
  * Node Name: `http://localhost:8080/users/10/block ()({reason})`
  * Method: `PUT`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `Set-Cookie: XSRF-TOKEN`
  * Other Info: ``
* URL: http://localhost:8080/users/me/preferences/chat-level
  * Node Name: `http://localhost:8080/users/me/preferences/chat-level ()({level})`
  * Method: `PUT`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `Set-Cookie: XSRF-TOKEN`
  * Other Info: ``
* URL: http://localhost:8080/users/me/preferences/notifications/GRADES
  * Node Name: `http://localhost:8080/users/me/preferences/notifications/GRADES ()({on})`
  * Method: `PUT`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `Set-Cookie: XSRF-TOKEN`
  * Other Info: ``

Instances: Systemic


### Solution

Ensure that the SameSite attribute is set to either 'lax' or ideally 'strict' for all cookies.

### Reference


* [ https://datatracker.ietf.org/doc/html/draft-ietf-httpbis-cookie-same-site ](https://datatracker.ietf.org/doc/html/draft-ietf-httpbis-cookie-same-site)


#### CWE Id: [ 1275 ](https://cwe.mitre.org/data/definitions/1275.html)


#### WASC Id: 13

#### Source ID: 3

### [ .env Information Leak ](https://www.zaproxy.org/docs/alerts/40034/)



##### Informational (Low)

### Description

One or more .env files seems to have been located on the server. These files often expose infrastructure or administrative account credentials, API or APP keys, or other sensitive configuration information.

* URL: http://localhost:8080/.env
  * Node Name: `http://localhost:8080/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/academic-years/.env
  * Node Name: `http://localhost:8080/academic-years/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/academic-years/10/.env
  * Node Name: `http://localhost:8080/academic-years/10/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/academic-years/10/days-off/.env
  * Node Name: `http://localhost:8080/academic-years/10/days-off/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/academic-years/10/semesters/.env
  * Node Name: `http://localhost:8080/academic-years/10/semesters/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/academic-years/10/semesters/10/.env
  * Node Name: `http://localhost:8080/academic-years/10/semesters/10/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/academic-years/10/semesters/10/schedule/.env
  * Node Name: `http://localhost:8080/academic-years/10/semesters/10/schedule/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/academic-years/10/semesters/10/schedule/generations/.env
  * Node Name: `http://localhost:8080/academic-years/10/semesters/10/schedule/generations/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/academic-years/10/semesters/10/schedule/move-requests/.env
  * Node Name: `http://localhost:8080/academic-years/10/semesters/10/schedule/move-requests/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/academic-years/10/semesters/10/schedule/move-requests/10/.env
  * Node Name: `http://localhost:8080/academic-years/10/semesters/10/schedule/move-requests/10/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/achievements/.env
  * Node Name: `http://localhost:8080/achievements/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/blocks/.env
  * Node Name: `http://localhost:8080/blocks/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/calendar/.env
  * Node Name: `http://localhost:8080/calendar/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/calendar/feed/.env
  * Node Name: `http://localhost:8080/calendar/feed/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/categories/.env
  * Node Name: `http://localhost:8080/categories/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/chats/.env
  * Node Name: `http://localhost:8080/chats/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/chats/10/.env
  * Node Name: `http://localhost:8080/chats/10/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/chats/10/members/.env
  * Node Name: `http://localhost:8080/chats/10/members/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/chats/10/messages/.env
  * Node Name: `http://localhost:8080/chats/10/messages/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/chats/10/messages/10/.env
  * Node Name: `http://localhost:8080/chats/10/messages/10/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/chats/10/messages/10/attachments/.env
  * Node Name: `http://localhost:8080/chats/10/messages/10/attachments/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/chats/direct/.env
  * Node Name: `http://localhost:8080/chats/direct/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/chats/direct/10/.env
  * Node Name: `http://localhost:8080/chats/direct/10/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/degrees/.env
  * Node Name: `http://localhost:8080/degrees/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/groups/.env
  * Node Name: `http://localhost:8080/groups/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/helpdesk/.env
  * Node Name: `http://localhost:8080/helpdesk/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/helpdesk/tickets/.env
  * Node Name: `http://localhost:8080/helpdesk/tickets/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/helpdesk/tickets/10/.env
  * Node Name: `http://localhost:8080/helpdesk/tickets/10/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/notes/.env
  * Node Name: `http://localhost:8080/notes/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/notifications/.env
  * Node Name: `http://localhost:8080/notifications/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/notifications/10/.env
  * Node Name: `http://localhost:8080/notifications/10/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/ratings/.env
  * Node Name: `http://localhost:8080/ratings/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/rooms/.env
  * Node Name: `http://localhost:8080/rooms/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/rooms/10/.env
  * Node Name: `http://localhost:8080/rooms/10/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/store/.env
  * Node Name: `http://localhost:8080/store/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/store/10/.env
  * Node Name: `http://localhost:8080/store/10/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/students/.env
  * Node Name: `http://localhost:8080/students/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/students/10/.env
  * Node Name: `http://localhost:8080/students/10/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/students/import/.env
  * Node Name: `http://localhost:8080/students/import/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/students/me/.env
  * Node Name: `http://localhost:8080/students/me/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/students/me/items/.env
  * Node Name: `http://localhost:8080/students/me/items/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/students/me/items/10/.env
  * Node Name: `http://localhost:8080/students/me/items/10/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/students/me/profile/.env
  * Node Name: `http://localhost:8080/students/me/profile/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/students/me/subjects/.env
  * Node Name: `http://localhost:8080/students/me/subjects/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/students/me/subjects/10/.env
  * Node Name: `http://localhost:8080/students/me/subjects/10/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/study-rooms/.env
  * Node Name: `http://localhost:8080/study-rooms/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/study-rooms/10/.env
  * Node Name: `http://localhost:8080/study-rooms/10/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/subject-editions/.env
  * Node Name: `http://localhost:8080/subject-editions/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/subject-editions/10/.env
  * Node Name: `http://localhost:8080/subject-editions/10/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/subject-editions/10/assignments/.env
  * Node Name: `http://localhost:8080/subject-editions/10/assignments/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/subject-editions/10/assignments/10/.env
  * Node Name: `http://localhost:8080/subject-editions/10/assignments/10/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/subject-editions/10/assignments/10/grades/.env
  * Node Name: `http://localhost:8080/subject-editions/10/assignments/10/grades/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/subject-editions/10/assignments/10/groups/.env
  * Node Name: `http://localhost:8080/subject-editions/10/assignments/10/groups/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/subject-editions/10/assignments/10/sessions/.env
  * Node Name: `http://localhost:8080/subject-editions/10/assignments/10/sessions/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/subject-editions/10/assignments/10/sessions/presentations/.env
  * Node Name: `http://localhost:8080/subject-editions/10/assignments/10/sessions/presentations/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/subject-editions/10/assignments/10/sessions/students/.env
  * Node Name: `http://localhost:8080/subject-editions/10/assignments/10/sessions/students/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/subject-editions/10/attendance/.env
  * Node Name: `http://localhost:8080/subject-editions/10/attendance/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/subject-editions/10/class-sections/.env
  * Node Name: `http://localhost:8080/subject-editions/10/class-sections/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/subject-editions/10/class-sections/classSection/.env
  * Node Name: `http://localhost:8080/subject-editions/10/class-sections/classSection/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/subject-editions/10/enrolments/.env
  * Node Name: `http://localhost:8080/subject-editions/10/enrolments/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/subject-editions/10/enrolments/10/.env
  * Node Name: `http://localhost:8080/subject-editions/10/enrolments/10/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/subject-editions/enrolments/.env
  * Node Name: `http://localhost:8080/subject-editions/enrolments/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/subject-editions/enrolments/import/.env
  * Node Name: `http://localhost:8080/subject-editions/enrolments/import/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/subject-editions/groups/.env
  * Node Name: `http://localhost:8080/subject-editions/groups/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/subject-editions/groups/import/.env
  * Node Name: `http://localhost:8080/subject-editions/groups/import/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/subjects/.env
  * Node Name: `http://localhost:8080/subjects/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/subjects/10/.env
  * Node Name: `http://localhost:8080/subjects/10/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/subjects/10/editions/.env
  * Node Name: `http://localhost:8080/subjects/10/editions/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/support/.env
  * Node Name: `http://localhost:8080/support/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/support/tickets/token/.env
  * Node Name: `http://localhost:8080/support/tickets/token/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/teachers/.env
  * Node Name: `http://localhost:8080/teachers/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/teachers/me/.env
  * Node Name: `http://localhost:8080/teachers/me/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/teachers/me/unavailability/.env
  * Node Name: `http://localhost:8080/teachers/me/unavailability/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/tickets/.env
  * Node Name: `http://localhost:8080/tickets/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/tickets/10/.env
  * Node Name: `http://localhost:8080/tickets/10/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/timetables/.env
  * Node Name: `http://localhost:8080/timetables/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/timetables/rooms/.env
  * Node Name: `http://localhost:8080/timetables/rooms/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/timetables/subject-editions/.env
  * Node Name: `http://localhost:8080/timetables/subject-editions/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/timetables/subject-editions/10/.env
  * Node Name: `http://localhost:8080/timetables/subject-editions/10/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/timetables/subject-editions/10/class-sections/.env
  * Node Name: `http://localhost:8080/timetables/subject-editions/10/class-sections/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/timetables/teachers/.env
  * Node Name: `http://localhost:8080/timetables/teachers/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/tutor-applications/.env
  * Node Name: `http://localhost:8080/tutor-applications/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/tutor-applications/10/.env
  * Node Name: `http://localhost:8080/tutor-applications/10/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/tutors/.env
  * Node Name: `http://localhost:8080/tutors/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/tutors/me/.env
  * Node Name: `http://localhost:8080/tutors/me/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/users/.env
  * Node Name: `http://localhost:8080/users/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/users/10/.env
  * Node Name: `http://localhost:8080/users/10/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/users/me/.env
  * Node Name: `http://localhost:8080/users/me/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/users/me/preferences/.env
  * Node Name: `http://localhost:8080/users/me/preferences/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/users/me/preferences/notifications/.env
  * Node Name: `http://localhost:8080/users/me/preferences/notifications/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/v3/.env
  * Node Name: `http://localhost:8080/v3/.env`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code the .env file may be protected by an authentication or authorization mechanism.`


Instances: 91

### Solution

Ensure the .env file is not accessible.

### Reference


* [ https://www.google.com/search?q=db_password+filetype%3Aenv ](https://www.google.com/search?q=db_password+filetype%3Aenv)


#### CWE Id: [ 215 ](https://cwe.mitre.org/data/definitions/215.html)


#### WASC Id: 13

#### Source ID: 1

### [ .htaccess Information Leak ](https://www.zaproxy.org/docs/alerts/40032/)



##### Informational (Low)

### Description

htaccess files can be used to alter the configuration of the Apache Web Server software to enable/disable additional functionality and features that the Apache Web Server software has to offer.

* URL: http://localhost:8080/.htaccess
  * Node Name: `http://localhost:8080/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/academic-years/.htaccess
  * Node Name: `http://localhost:8080/academic-years/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/academic-years/10/.htaccess
  * Node Name: `http://localhost:8080/academic-years/10/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/academic-years/10/days-off/.htaccess
  * Node Name: `http://localhost:8080/academic-years/10/days-off/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/academic-years/10/semesters/.htaccess
  * Node Name: `http://localhost:8080/academic-years/10/semesters/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/academic-years/10/semesters/10/.htaccess
  * Node Name: `http://localhost:8080/academic-years/10/semesters/10/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/academic-years/10/semesters/10/schedule/.htaccess
  * Node Name: `http://localhost:8080/academic-years/10/semesters/10/schedule/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/academic-years/10/semesters/10/schedule/generations/.htaccess
  * Node Name: `http://localhost:8080/academic-years/10/semesters/10/schedule/generations/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/academic-years/10/semesters/10/schedule/move-requests/.htaccess
  * Node Name: `http://localhost:8080/academic-years/10/semesters/10/schedule/move-requests/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/academic-years/10/semesters/10/schedule/move-requests/10/.htaccess
  * Node Name: `http://localhost:8080/academic-years/10/semesters/10/schedule/move-requests/10/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/achievements/.htaccess
  * Node Name: `http://localhost:8080/achievements/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/blocks/.htaccess
  * Node Name: `http://localhost:8080/blocks/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/calendar/.htaccess
  * Node Name: `http://localhost:8080/calendar/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/calendar/feed/.htaccess
  * Node Name: `http://localhost:8080/calendar/feed/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/categories/.htaccess
  * Node Name: `http://localhost:8080/categories/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/chats/.htaccess
  * Node Name: `http://localhost:8080/chats/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/chats/10/.htaccess
  * Node Name: `http://localhost:8080/chats/10/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/chats/10/members/.htaccess
  * Node Name: `http://localhost:8080/chats/10/members/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/chats/10/messages/.htaccess
  * Node Name: `http://localhost:8080/chats/10/messages/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/chats/10/messages/10/.htaccess
  * Node Name: `http://localhost:8080/chats/10/messages/10/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/chats/10/messages/10/attachments/.htaccess
  * Node Name: `http://localhost:8080/chats/10/messages/10/attachments/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/chats/direct/.htaccess
  * Node Name: `http://localhost:8080/chats/direct/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/chats/direct/10/.htaccess
  * Node Name: `http://localhost:8080/chats/direct/10/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/degrees/.htaccess
  * Node Name: `http://localhost:8080/degrees/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/groups/.htaccess
  * Node Name: `http://localhost:8080/groups/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/helpdesk/.htaccess
  * Node Name: `http://localhost:8080/helpdesk/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/helpdesk/tickets/.htaccess
  * Node Name: `http://localhost:8080/helpdesk/tickets/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/helpdesk/tickets/10/.htaccess
  * Node Name: `http://localhost:8080/helpdesk/tickets/10/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/notes/.htaccess
  * Node Name: `http://localhost:8080/notes/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/notifications/.htaccess
  * Node Name: `http://localhost:8080/notifications/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/notifications/10/.htaccess
  * Node Name: `http://localhost:8080/notifications/10/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/ratings/.htaccess
  * Node Name: `http://localhost:8080/ratings/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/rooms/.htaccess
  * Node Name: `http://localhost:8080/rooms/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/rooms/10/.htaccess
  * Node Name: `http://localhost:8080/rooms/10/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/store/.htaccess
  * Node Name: `http://localhost:8080/store/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/store/10/.htaccess
  * Node Name: `http://localhost:8080/store/10/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/students/.htaccess
  * Node Name: `http://localhost:8080/students/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/students/10/.htaccess
  * Node Name: `http://localhost:8080/students/10/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/students/import/.htaccess
  * Node Name: `http://localhost:8080/students/import/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/students/me/.htaccess
  * Node Name: `http://localhost:8080/students/me/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/students/me/items/.htaccess
  * Node Name: `http://localhost:8080/students/me/items/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/students/me/items/10/.htaccess
  * Node Name: `http://localhost:8080/students/me/items/10/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/students/me/profile/.htaccess
  * Node Name: `http://localhost:8080/students/me/profile/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/students/me/subjects/.htaccess
  * Node Name: `http://localhost:8080/students/me/subjects/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/students/me/subjects/10/.htaccess
  * Node Name: `http://localhost:8080/students/me/subjects/10/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/study-rooms/.htaccess
  * Node Name: `http://localhost:8080/study-rooms/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/study-rooms/10/.htaccess
  * Node Name: `http://localhost:8080/study-rooms/10/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/subject-editions/.htaccess
  * Node Name: `http://localhost:8080/subject-editions/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/subject-editions/10/.htaccess
  * Node Name: `http://localhost:8080/subject-editions/10/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/subject-editions/10/assignments/.htaccess
  * Node Name: `http://localhost:8080/subject-editions/10/assignments/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/subject-editions/10/assignments/10/.htaccess
  * Node Name: `http://localhost:8080/subject-editions/10/assignments/10/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/subject-editions/10/assignments/10/grades/.htaccess
  * Node Name: `http://localhost:8080/subject-editions/10/assignments/10/grades/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/subject-editions/10/assignments/10/groups/.htaccess
  * Node Name: `http://localhost:8080/subject-editions/10/assignments/10/groups/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/subject-editions/10/assignments/10/sessions/.htaccess
  * Node Name: `http://localhost:8080/subject-editions/10/assignments/10/sessions/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/subject-editions/10/assignments/10/sessions/presentations/.htaccess
  * Node Name: `http://localhost:8080/subject-editions/10/assignments/10/sessions/presentations/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/subject-editions/10/assignments/10/sessions/students/.htaccess
  * Node Name: `http://localhost:8080/subject-editions/10/assignments/10/sessions/students/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/subject-editions/10/attendance/.htaccess
  * Node Name: `http://localhost:8080/subject-editions/10/attendance/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/subject-editions/10/class-sections/.htaccess
  * Node Name: `http://localhost:8080/subject-editions/10/class-sections/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/subject-editions/10/class-sections/classSection/.htaccess
  * Node Name: `http://localhost:8080/subject-editions/10/class-sections/classSection/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/subject-editions/10/enrolments/.htaccess
  * Node Name: `http://localhost:8080/subject-editions/10/enrolments/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/subject-editions/10/enrolments/10/.htaccess
  * Node Name: `http://localhost:8080/subject-editions/10/enrolments/10/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/subject-editions/enrolments/.htaccess
  * Node Name: `http://localhost:8080/subject-editions/enrolments/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/subject-editions/enrolments/import/.htaccess
  * Node Name: `http://localhost:8080/subject-editions/enrolments/import/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/subject-editions/groups/.htaccess
  * Node Name: `http://localhost:8080/subject-editions/groups/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/subject-editions/groups/import/.htaccess
  * Node Name: `http://localhost:8080/subject-editions/groups/import/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/subjects/.htaccess
  * Node Name: `http://localhost:8080/subjects/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/subjects/10/.htaccess
  * Node Name: `http://localhost:8080/subjects/10/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/subjects/10/editions/.htaccess
  * Node Name: `http://localhost:8080/subjects/10/editions/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/support/.htaccess
  * Node Name: `http://localhost:8080/support/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/support/tickets/token/.htaccess
  * Node Name: `http://localhost:8080/support/tickets/token/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/teachers/.htaccess
  * Node Name: `http://localhost:8080/teachers/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/teachers/me/.htaccess
  * Node Name: `http://localhost:8080/teachers/me/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/teachers/me/unavailability/.htaccess
  * Node Name: `http://localhost:8080/teachers/me/unavailability/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/tickets/.htaccess
  * Node Name: `http://localhost:8080/tickets/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/tickets/10/.htaccess
  * Node Name: `http://localhost:8080/tickets/10/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/timetables/.htaccess
  * Node Name: `http://localhost:8080/timetables/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/timetables/rooms/.htaccess
  * Node Name: `http://localhost:8080/timetables/rooms/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/timetables/subject-editions/.htaccess
  * Node Name: `http://localhost:8080/timetables/subject-editions/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/timetables/subject-editions/10/.htaccess
  * Node Name: `http://localhost:8080/timetables/subject-editions/10/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/timetables/subject-editions/10/class-sections/.htaccess
  * Node Name: `http://localhost:8080/timetables/subject-editions/10/class-sections/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/timetables/teachers/.htaccess
  * Node Name: `http://localhost:8080/timetables/teachers/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/tutor-applications/.htaccess
  * Node Name: `http://localhost:8080/tutor-applications/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/tutor-applications/10/.htaccess
  * Node Name: `http://localhost:8080/tutor-applications/10/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/tutors/.htaccess
  * Node Name: `http://localhost:8080/tutors/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/tutors/me/.htaccess
  * Node Name: `http://localhost:8080/tutors/me/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/users/.htaccess
  * Node Name: `http://localhost:8080/users/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/users/10/.htaccess
  * Node Name: `http://localhost:8080/users/10/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/users/me/.htaccess
  * Node Name: `http://localhost:8080/users/me/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/users/me/preferences/.htaccess
  * Node Name: `http://localhost:8080/users/me/preferences/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/users/me/preferences/notifications/.htaccess
  * Node Name: `http://localhost:8080/users/me/preferences/notifications/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/v3/.htaccess
  * Node Name: `http://localhost:8080/v3/.htaccess`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code htaccess file may be protected by an authentication or authorization mechanism.`


Instances: 91

### Solution

Ensure the .htaccess file is not accessible.

### Reference


* [ https://developer.mozilla.org/en-US/docs/Learn_web_development/Extensions/Server-side/Apache_Configuration_htaccess ](https://developer.mozilla.org/en-US/docs/Learn_web_development/Extensions/Server-side/Apache_Configuration_htaccess)
* [ https://httpd.apache.org/docs/2.4/howto/htaccess.html ](https://httpd.apache.org/docs/2.4/howto/htaccess.html)


#### CWE Id: [ 94 ](https://cwe.mitre.org/data/definitions/94.html)


#### WASC Id: 14

#### Source ID: 1

### [ Authentication Request Identified ](https://www.zaproxy.org/docs/alerts/10111/)



##### Informational (High)

### Description

The given request has been identified as an authentication request. The 'Other Info' field contains a set of key=value lines which identify any relevant fields. If the request is in a context which has an Authentication Method set to "Auto-Detect" then this rule will change the authentication to match the request identified.

* URL: http://localhost:8080/users/reset-password
  * Node Name: `http://localhost:8080/users/reset-password ()({email,code,newPassword})`
  * Method: `POST`
  * Parameter: `email`
  * Attack: ``
  * Evidence: `newPassword`
  * Other Info: `userParam=email
userValue=zaproxy@example.com
passwordParam=newPassword`
* URL: http://localhost:8080/users/login
  * Node Name: `http://localhost:8080/users/login ()({email,password})`
  * Method: `POST`
  * Parameter: `email`
  * Attack: ``
  * Evidence: `password`
  * Other Info: `userParam=email
userValue=zaproxy@example.com
passwordParam=password`


Instances: 2

### Solution

This is an informational alert rather than a vulnerability and so there is nothing to fix.

### Reference


* [ https://www.zaproxy.org/docs/desktop/addons/authentication-helper/auth-req-id/ ](https://www.zaproxy.org/docs/desktop/addons/authentication-helper/auth-req-id/)



#### Source ID: 3

### [ ELMAH Information Leak ](https://www.zaproxy.org/docs/alerts/40028/)



##### Informational (Low)

### Description

The Error Logging Modules and Handlers (ELMAH [elmah.axd]) HTTP Module was found to be available. This module can leak a significant amount of valuable information.

* URL: http://localhost:8080/elmah.axd
  * Node Name: `http://localhost:8080/elmah.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code ELMAH may be protected by an authentication or authorization mechanism.`


Instances: 1

### Solution

Consider whether or not ELMAH is actually required in production, if it isn't then disable it. If it is then ensure access to it requires authentication and authorization. See also: https://elmah.github.io/a/securing-error-log-pages/

### Reference


* [ https://www.troyhunt.com/aspnet-session-hijacking-with-google/ ](https://www.troyhunt.com/aspnet-session-hijacking-with-google/)
* [ https://www.nuget.org/packages/elmah ](https://www.nuget.org/packages/elmah)
* [ https://elmah.github.io/ ](https://elmah.github.io/)


#### CWE Id: [ 94 ](https://cwe.mitre.org/data/definitions/94.html)


#### WASC Id: 14

#### Source ID: 1

### [ Hidden File Found ](https://www.zaproxy.org/docs/alerts/40035/)



##### Informational (Low)

### Description

A sensitive file was identified as accessible or available. This may leak administrative, configuration, or credential information which can be leveraged by a malicious individual to further attack the system or conduct social engineering efforts.

* URL: http://localhost:8080/users/.DS_Store
  * Node Name: `http://localhost:8080/users/.DS_Store`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `ds_store`
* URL: http://localhost:8080/users/._darcs
  * Node Name: `http://localhost:8080/users/._darcs`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: ``
* URL: http://localhost:8080/users/.bzr
  * Node Name: `http://localhost:8080/users/.bzr`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: ``
* URL: http://localhost:8080/users/.git/config
  * Node Name: `http://localhost:8080/users/.git/config`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `git_dir`
* URL: http://localhost:8080/users/.hg
  * Node Name: `http://localhost:8080/users/.hg`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: ``
* URL: http://localhost:8080/users/.idea/WebServers.xml
  * Node Name: `http://localhost:8080/users/.idea/WebServers.xml`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `idea`
* URL: http://localhost:8080/users/.php_cs.cache
  * Node Name: `http://localhost:8080/users/.php_cs.cache`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `php_cs_cache`
* URL: http://localhost:8080/users/.ssh/id_dsa
  * Node Name: `http://localhost:8080/users/.ssh/id_dsa`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `keys`
* URL: http://localhost:8080/users/.ssh/id_rsa
  * Node Name: `http://localhost:8080/users/.ssh/id_rsa`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `keys`
* URL: http://localhost:8080/users/.svn/entries
  * Node Name: `http://localhost:8080/users/.svn/entries`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `svn_dir`
* URL: http://localhost:8080/users/.svn/wc.db
  * Node Name: `http://localhost:8080/users/.svn/wc.db`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `svn_dir`
* URL: http://localhost:8080/users/BitKeeper
  * Node Name: `http://localhost:8080/users/BitKeeper`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: ``
* URL: http://localhost:8080/users/CHANGELOG.txt
  * Node Name: `http://localhost:8080/users/CHANGELOG.txt`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `drupal`
* URL: http://localhost:8080/users/CVS/root
  * Node Name: `http://localhost:8080/users/CVS/root`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `cvs_dir`
* URL: http://localhost:8080/users/DEADJOE
  * Node Name: `http://localhost:8080/users/DEADJOE`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `deadjoe`
* URL: http://localhost:8080/users/FileZilla.xml
  * Node Name: `http://localhost:8080/users/FileZilla.xml`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `filezilla_xml`
* URL: http://localhost:8080/users/WS_FTP.INI
  * Node Name: `http://localhost:8080/users/WS_FTP.INI`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `wsftp_ini`
* URL: http://localhost:8080/users/WS_FTP.ini
  * Node Name: `http://localhost:8080/users/WS_FTP.ini`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `wsftp_ini`
* URL: http://localhost:8080/users/WinSCP.ini
  * Node Name: `http://localhost:8080/users/WinSCP.ini`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `winscp_ini`
* URL: http://localhost:8080/users/_framework/blazor.boot.json
  * Node Name: `http://localhost:8080/users/_framework/blazor.boot.json`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Blazor

This Blazor config file often lists DLLs which in turn may contain credentials or other sensitive details.`
* URL: http://localhost:8080/users/_wpeprivate/config.json
  * Node Name: `http://localhost:8080/users/_wpeprivate/config.json`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `wordpress/WPEngine`
* URL: http://localhost:8080/users/adminer.php
  * Node Name: `http://localhost:8080/users/adminer.php`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `adminer`
* URL: http://localhost:8080/users/app/etc/local.xml
  * Node Name: `http://localhost:8080/users/app/etc/local.xml`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `magento_config`
* URL: http://localhost:8080/users/composer.json
  * Node Name: `http://localhost:8080/users/composer.json`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `composer`
* URL: http://localhost:8080/users/composer.lock
  * Node Name: `http://localhost:8080/users/composer.lock`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `composer`
* URL: http://localhost:8080/users/config/database.yml
  * Node Name: `http://localhost:8080/users/config/database.yml`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `rails_database_yml`
* URL: http://localhost:8080/users/config/databases.yml
  * Node Name: `http://localhost:8080/users/config/databases.yml`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `symfony_databases_yml`
* URL: http://localhost:8080/users/core
  * Node Name: `http://localhost:8080/users/core`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `coredump`
* URL: http://localhost:8080/users/filezilla.xml
  * Node Name: `http://localhost:8080/users/filezilla.xml`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `filezilla_xml`
* URL: http://localhost:8080/users/i.php
  * Node Name: `http://localhost:8080/users/i.php`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `phpinfo`
* URL: http://localhost:8080/users/id_dsa
  * Node Name: `http://localhost:8080/users/id_dsa`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `keys`
* URL: http://localhost:8080/users/id_rsa
  * Node Name: `http://localhost:8080/users/id_rsa`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `keys`
* URL: http://localhost:8080/users/info.php
  * Node Name: `http://localhost:8080/users/info.php`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `phpinfo`
* URL: http://localhost:8080/users/key.pem
  * Node Name: `http://localhost:8080/users/key.pem`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `keys`
* URL: http://localhost:8080/users/lfm.php
  * Node Name: `http://localhost:8080/users/lfm.php`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `lfm_php`
* URL: http://localhost:8080/users/myserver.key
  * Node Name: `http://localhost:8080/users/myserver.key`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `keys`
* URL: http://localhost:8080/users/phpinfo.php
  * Node Name: `http://localhost:8080/users/phpinfo.php`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `phpinfo`
* URL: http://localhost:8080/users/privatekey.key
  * Node Name: `http://localhost:8080/users/privatekey.key`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `keys`
* URL: http://localhost:8080/users/server-info
  * Node Name: `http://localhost:8080/users/server-info`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `apache_server_info`
* URL: http://localhost:8080/users/server-status
  * Node Name: `http://localhost:8080/users/server-status`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `apache_server_status`
* URL: http://localhost:8080/users/server.key
  * Node Name: `http://localhost:8080/users/server.key`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `keys`
* URL: http://localhost:8080/users/sftp-config.json
  * Node Name: `http://localhost:8080/users/sftp-config.json`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `sftp_config`
* URL: http://localhost:8080/users/sitemanager.xml
  * Node Name: `http://localhost:8080/users/sitemanager.xml`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `filezilla_xml`
* URL: http://localhost:8080/users/sites/default/files/.ht.sqlite
  * Node Name: `http://localhost:8080/users/sites/default/files/.ht.sqlite`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `drupaldb`
* URL: http://localhost:8080/users/sites/default/private/files/backup_migrate/scheduled/test.txt
  * Node Name: `http://localhost:8080/users/sites/default/private/files/backup_migrate/scheduled/test.txt`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `drupal_backup_migrate`
* URL: http://localhost:8080/users/test.php
  * Node Name: `http://localhost:8080/users/test.php`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `phpinfo`
* URL: http://localhost:8080/users/vb_test.php
  * Node Name: `http://localhost:8080/users/vb_test.php`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `vb_test`
* URL: http://localhost:8080/users/vim_settings.xml
  * Node Name: `http://localhost:8080/users/vim_settings.xml`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `jetbrains_vim_settings`
* URL: http://localhost:8080/users/winscp.ini
  * Node Name: `http://localhost:8080/users/winscp.ini`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `winscp_ini`
* URL: http://localhost:8080/users/ws_ftp.ini
  * Node Name: `http://localhost:8080/users/ws_ftp.ini`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `wsftp_ini`


Instances: 50

### Solution

Consider whether or not the component is actually required in production, if it isn't then disable it. If it is then ensure access to it requires appropriate authentication and authorization, or limit exposure to internal systems or specific source IPs, etc.

### Reference


* [ https://blog.hboeck.de/archives/892-Introducing-Snallygaster-a-Tool-to-Scan-for-Secrets-on-Web-Servers.html ](https://blog.hboeck.de/archives/892-Introducing-Snallygaster-a-Tool-to-Scan-for-Secrets-on-Web-Servers.html)


#### CWE Id: [ 538 ](https://cwe.mitre.org/data/definitions/538.html)


#### WASC Id: 13

#### Source ID: 1

### [ Session Management Response Identified ](https://www.zaproxy.org/docs/alerts/10112/)



##### Informational (Medium)

### Description

The given response has been identified as containing a session management token. The 'Other Info' field contains a set of header tokens that can be used in the Header Based Session Management Method. If the request is in a context which has a Session Management Method set to "Auto-Detect" then this rule will change the session management to use the tokens identified.

* URL: http://localhost:8080/academic-years/10/days-off/10
  * Node Name: `http://localhost:8080/academic-years/10/days-off/10`
  * Method: `DELETE`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/blocks/10
  * Node Name: `http://localhost:8080/blocks/10`
  * Method: `DELETE`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/chats/10/members/10
  * Node Name: `http://localhost:8080/chats/10/members/10`
  * Method: `DELETE`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/chats/10/messages/10
  * Node Name: `http://localhost:8080/chats/10/messages/10`
  * Method: `DELETE`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/chats/10/messages/10/reaction
  * Node Name: `http://localhost:8080/chats/10/messages/10/reaction`
  * Method: `DELETE`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/notes/10
  * Node Name: `http://localhost:8080/notes/10`
  * Method: `DELETE`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/students/10/statute
  * Node Name: `http://localhost:8080/students/10/statute`
  * Method: `DELETE`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/students/me/items/10/worn
  * Node Name: `http://localhost:8080/students/me/items/10/worn`
  * Method: `DELETE`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/subject-editions/10/assignments/10
  * Node Name: `http://localhost:8080/subject-editions/10/assignments/10`
  * Method: `DELETE`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/subject-editions/10/assignments/10/groups/draft
  * Node Name: `http://localhost:8080/subject-editions/10/assignments/10/groups/draft`
  * Method: `DELETE`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/subject-editions/10/assignments/10/sessions/10
  * Node Name: `http://localhost:8080/subject-editions/10/assignments/10/sessions/10`
  * Method: `DELETE`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/subject-editions/10/attendance%3FclassSection=classSection&startsAt=startsAt
  * Node Name: `http://localhost:8080/subject-editions/10/attendance (classSection,startsAt)`
  * Method: `DELETE`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/academic-years/
  * Node Name: `http://localhost:8080/academic-years/`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/academic-years/10/days-off
  * Node Name: `http://localhost:8080/academic-years/10/days-off`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/academic-years/10/semesters/10/schedule%3Fstatus=DRAFT
  * Node Name: `http://localhost:8080/academic-years/10/semesters/10/schedule (status)`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/academic-years/10/semesters/10/schedule/check
  * Node Name: `http://localhost:8080/academic-years/10/semesters/10/schedule/check`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/academic-years/10/semesters/10/schedule/generations/id
  * Node Name: `http://localhost:8080/academic-years/10/semesters/10/schedule/generations/id`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/academic-years/10/semesters/10/schedule/generations/latest
  * Node Name: `http://localhost:8080/academic-years/10/semesters/10/schedule/generations/latest`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/academic-years/10/semesters/10/schedule/move-requests
  * Node Name: `http://localhost:8080/academic-years/10/semesters/10/schedule/move-requests`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/academic-years/10/semesters/10/schedule/move-requests/10/options
  * Node Name: `http://localhost:8080/academic-years/10/semesters/10/schedule/move-requests/10/options`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/academic-years/next
  * Node Name: `http://localhost:8080/academic-years/next`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/achievements/certificates/code
  * Node Name: `http://localhost:8080/achievements/certificates/code`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/achievements/me
  * Node Name: `http://localhost:8080/achievements/me`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/blocks/
  * Node Name: `http://localhost:8080/blocks/`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/calendar%3Ffrom=from&to=to&type=LESSON&subjectEditionId=10
  * Node Name: `http://localhost:8080/calendar (from,subjectEditionId,to,type)`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/calendar/feed/token.ics
  * Node Name: `http://localhost:8080/calendar/feed/token.ics`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/calendar/subscription
  * Node Name: `http://localhost:8080/calendar/subscription`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/categories/
  * Node Name: `http://localhost:8080/categories/`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/categories/10
  * Node Name: `http://localhost:8080/categories/10`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/chats/
  * Node Name: `http://localhost:8080/chats/`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/chats/10/members
  * Node Name: `http://localhost:8080/chats/10/members`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/chats/10/messages%3Fbefore=10&after=10
  * Node Name: `http://localhost:8080/chats/10/messages (after,before)`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/chats/10/messages/10/around
  * Node Name: `http://localhost:8080/chats/10/messages/10/around`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/chats/10/messages/10/attachments/10
  * Node Name: `http://localhost:8080/chats/10/messages/10/attachments/10`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/chats/10/messages/search%3Ftext=text&before=10
  * Node Name: `http://localhost:8080/chats/10/messages/search (before,text)`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/chats/10/notification-level
  * Node Name: `http://localhost:8080/chats/10/notification-level`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/chats/10/picture
  * Node Name: `http://localhost:8080/chats/10/picture`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/chats/direct/10
  * Node Name: `http://localhost:8080/chats/direct/10`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/chats/online
  * Node Name: `http://localhost:8080/chats/online`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/chats/unread-count
  * Node Name: `http://localhost:8080/chats/unread-count`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/degrees/
  * Node Name: `http://localhost:8080/degrees/`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/degrees/10
  * Node Name: `http://localhost:8080/degrees/10`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/groups/analytics%3FacademicYear=10&subjectEditionId=10&classSection=classSection&groupId=10
  * Node Name: `http://localhost:8080/groups/analytics (academicYear,classSection,groupId,subjectEditionId)`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/helpdesk/tickets/%3Fpage=0
  * Node Name: `http://localhost:8080/helpdesk/tickets/ (page)`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/helpdesk/tickets/10
  * Node Name: `http://localhost:8080/helpdesk/tickets/10`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/notes/
  * Node Name: `http://localhost:8080/notes/`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/notifications/%3Fpage=0
  * Node Name: `http://localhost:8080/notifications/ (page)`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/notifications/unread-count
  * Node Name: `http://localhost:8080/notifications/unread-count`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/ratings/pending
  * Node Name: `http://localhost:8080/ratings/pending`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/rooms/
  * Node Name: `http://localhost:8080/rooms/`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/rooms/10
  * Node Name: `http://localhost:8080/rooms/10`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/store/
  * Node Name: `http://localhost:8080/store/`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/students/%3Fsearch=ZAP&degreeId=10&curricularYear=10&status=ACTIVE&page=0
  * Node Name: `http://localhost:8080/students/ (curricularYear,degreeId,page,search,status)`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/students/10
  * Node Name: `http://localhost:8080/students/10`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/students/10/pfp
  * Node Name: `http://localhost:8080/students/10/pfp`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/students/10/profile
  * Node Name: `http://localhost:8080/students/10/profile`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/students/10/ratings
  * Node Name: `http://localhost:8080/students/10/ratings`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/students/import/template
  * Node Name: `http://localhost:8080/students/import/template`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/students/me/attendance
  * Node Name: `http://localhost:8080/students/me/attendance`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/students/me/coins
  * Node Name: `http://localhost:8080/students/me/coins`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/students/me/grades
  * Node Name: `http://localhost:8080/students/me/grades`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/students/me/groups
  * Node Name: `http://localhost:8080/students/me/groups`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/students/me/items
  * Node Name: `http://localhost:8080/students/me/items`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/students/me/missions
  * Node Name: `http://localhost:8080/students/me/missions`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/students/me/profile
  * Node Name: `http://localhost:8080/students/me/profile`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/students/me/record
  * Node Name: `http://localhost:8080/students/me/record`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/students/me/subjects
  * Node Name: `http://localhost:8080/students/me/subjects`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/students/me/subjects/10/grades
  * Node Name: `http://localhost:8080/students/me/subjects/10/grades`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/study-rooms/%3FsubjectId=10&tutor=tutor&topic=topic&date=date
  * Node Name: `http://localhost:8080/study-rooms/ (date,subjectId,topic,tutor)`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/study-rooms/10
  * Node Name: `http://localhost:8080/study-rooms/10`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/study-rooms/10/participants
  * Node Name: `http://localhost:8080/study-rooms/10/participants`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/study-rooms/suggestions
  * Node Name: `http://localhost:8080/study-rooms/suggestions`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/subject-editions/
  * Node Name: `http://localhost:8080/subject-editions/`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/subject-editions/10/assignments/10
  * Node Name: `http://localhost:8080/subject-editions/10/assignments/10`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/subject-editions/10/assignments/10/groups
  * Node Name: `http://localhost:8080/subject-editions/10/assignments/10/groups`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/subject-editions/10/assignments/10/groups/export%3Fformat=CSV&language=en
  * Node Name: `http://localhost:8080/subject-editions/10/assignments/10/groups/export (format,language)`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/subject-editions/10/assignments/10/groups/generation
  * Node Name: `http://localhost:8080/subject-editions/10/assignments/10/groups/generation`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/subject-editions/10/assignments/10/sessions
  * Node Name: `http://localhost:8080/subject-editions/10/assignments/10/sessions`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/subject-editions/10/attendance%3FclassSection=classSection&startsAt=startsAt
  * Node Name: `http://localhost:8080/subject-editions/10/attendance (classSection,startsAt)`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/subject-editions/10/attendance/lessons%3FclassSection=classSection
  * Node Name: `http://localhost:8080/subject-editions/10/attendance/lessons (classSection)`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/subject-editions/10/classmates
  * Node Name: `http://localhost:8080/subject-editions/10/classmates`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/subject-editions/10/grades
  * Node Name: `http://localhost:8080/subject-editions/10/grades`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/subject-editions/10/students%3Fsearch=ZAP&classSection=classSection
  * Node Name: `http://localhost:8080/subject-editions/10/students (classSection,search)`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/subject-editions/current
  * Node Name: `http://localhost:8080/subject-editions/current`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/subject-editions/enrolments/import/template
  * Node Name: `http://localhost:8080/subject-editions/enrolments/import/template`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/subject-editions/groups/import/template
  * Node Name: `http://localhost:8080/subject-editions/groups/import/template`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/subjects/
  * Node Name: `http://localhost:8080/subjects/`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/subjects/10
  * Node Name: `http://localhost:8080/subjects/10`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/subjects/10/editions/current
  * Node Name: `http://localhost:8080/subjects/10/editions/current`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/support/tickets/token
  * Node Name: `http://localhost:8080/support/tickets/token`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/teachers/
  * Node Name: `http://localhost:8080/teachers/`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/teachers/me/unavailability
  * Node Name: `http://localhost:8080/teachers/me/unavailability`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/tickets/10
  * Node Name: `http://localhost:8080/tickets/10`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/tickets/mine
  * Node Name: `http://localhost:8080/tickets/mine`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/timetables/rooms/10%3Fweek=week
  * Node Name: `http://localhost:8080/timetables/rooms/10 (week)`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/timetables/subject-editions/10/class-sections/classSection%3Fweek=week
  * Node Name: `http://localhost:8080/timetables/subject-editions/10/class-sections/classSection (week)`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/timetables/teachers/10%3Fweek=week
  * Node Name: `http://localhost:8080/timetables/teachers/10 (week)`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/tutor-applications/%3FsubjectId=10
  * Node Name: `http://localhost:8080/tutor-applications/ (subjectId)`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/tutors/me/applicable-subjects
  * Node Name: `http://localhost:8080/tutors/me/applicable-subjects`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/tutors/me/subjects
  * Node Name: `http://localhost:8080/tutors/me/subjects`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/users/%3Fsearch=ZAP&status=ACTIVE&page=0
  * Node Name: `http://localhost:8080/users/ (page,search,status)`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/users/10/block-impact
  * Node Name: `http://localhost:8080/users/10/block-impact`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/users/chat-contacts%3Fsearch=ZAP&page=0
  * Node Name: `http://localhost:8080/users/chat-contacts (page,search)`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/users/me
  * Node Name: `http://localhost:8080/users/me`
  * Method: `GET`
  * Parameter: `JSESSIONID`
  * Attack: ``
  * Evidence: `JSESSIONID`
  * Other Info: `cookie:JSESSIONID
cookie:XSRF-TOKEN`
* URL: http://localhost:8080/users/me
  * Node Name: `http://localhost:8080/users/me`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/users/me/home
  * Node Name: `http://localhost:8080/users/me/home`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/users/me/preferences
  * Node Name: `http://localhost:8080/users/me/preferences`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/v3/api-docs
  * Node Name: `http://localhost:8080/v3/api-docs`
  * Method: `GET`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/notes/10
  * Node Name: `http://localhost:8080/notes/10 ()({text,colour,x,y})`
  * Method: `PATCH`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/academic-years/
  * Node Name: `http://localhost:8080/academic-years/ ()({startYear,semesters:{semester1Start,semester1End,semester2Start,semester2End}})`
  * Method: `POST`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/academic-years/10/days-off
  * Node Name: `http://localhost:8080/academic-years/10/days-off ()({firstDay,lastDay,reason})`
  * Method: `POST`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/academic-years/10/semesters/10/schedule/generations%3Fseconds=10
  * Node Name: `http://localhost:8080/academic-years/10/semesters/10/schedule/generations (seconds)`
  * Method: `POST`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/academic-years/10/semesters/10/schedule/move-requests/10/accept
  * Node Name: `http://localhost:8080/academic-years/10/semesters/10/schedule/move-requests/10/accept ()({day,start,roomId})`
  * Method: `POST`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/academic-years/10/semesters/10/schedule/move-requests/10/reject
  * Node Name: `http://localhost:8080/academic-years/10/semesters/10/schedule/move-requests/10/reject`
  * Method: `POST`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/academic-years/10/semesters/10/schedule/publish
  * Node Name: `http://localhost:8080/academic-years/10/semesters/10/schedule/publish`
  * Method: `POST`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/achievements/certificate
  * Node Name: `http://localhost:8080/achievements/certificate ()({achievements:[],language})`
  * Method: `POST`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/calendar/subscription
  * Node Name: `http://localhost:8080/calendar/subscription`
  * Method: `POST`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/categories/
  * Node Name: `http://localhost:8080/categories/ ()({name})`
  * Method: `POST`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/chats/10/leave
  * Node Name: `http://localhost:8080/chats/10/leave`
  * Method: `POST`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/chats/10/members
  * Node Name: `http://localhost:8080/chats/10/members ()({memberNumbers:[{}]})`
  * Method: `POST`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/chats/10/messages
  * Node Name: `http://localhost:8080/chats/10/messages ()({text,gifId,replyToId,sticker,mentions:[{}]})`
  * Method: `POST`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/chats/direct/10/messages
  * Node Name: `http://localhost:8080/chats/direct/10/messages ()({text,gifId,replyToId,sticker,mentions:[{}]})`
  * Method: `POST`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/chats/groups
  * Node Name: `http://localhost:8080/chats/groups ()({name,picture,memberNumbers:[{}]})`
  * Method: `POST`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/degrees/
  * Node Name: `http://localhost:8080/degrees/ ()({name,curricularYears})`
  * Method: `POST`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/helpdesk/tickets/10/replies
  * Node Name: `http://localhost:8080/helpdesk/tickets/10/replies ()({text})`
  * Method: `POST`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/notes/
  * Node Name: `http://localhost:8080/notes/ ()({text,colour,x,y})`
  * Method: `POST`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/store/10/purchase
  * Node Name: `http://localhost:8080/store/10/purchase`
  * Method: `POST`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/students/
  * Node Name: `http://localhost:8080/students/ ()({name,personalEmail,degreeProgramme,curricularYear})`
  * Method: `POST`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/students/10/resend-credentials
  * Node Name: `http://localhost:8080/students/10/resend-credentials ()({personalEmail})`
  * Method: `POST`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/students/import
  * Node Name: `http://localhost:8080/students/import ()({rows:[{number,name,absent,justified,attendance,statute}]})`
  * Method: `POST`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/students/import/preview
  * Node Name: `http://localhost:8080/students/import/preview ()(multipart:file)`
  * Method: `POST`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/students/personality-test
  * Node Name: `http://localhost:8080/students/personality-test ()({answers:[{}]})`
  * Method: `POST`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/study-rooms/
  * Node Name: `http://localhost:8080/study-rooms/ ()({subjectId,startsAt,endsAt,description,capacity,link})`
  * Method: `POST`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/study-rooms/10/attendance
  * Node Name: `http://localhost:8080/study-rooms/10/attendance ()({attendeeNumbers:[{}]})`
  * Method: `POST`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/study-rooms/10/cancel
  * Node Name: `http://localhost:8080/study-rooms/10/cancel ()({reason})`
  * Method: `POST`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/study-rooms/10/join
  * Node Name: `http://localhost:8080/study-rooms/10/join`
  * Method: `POST`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/study-rooms/10/leave
  * Node Name: `http://localhost:8080/study-rooms/10/leave`
  * Method: `POST`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/study-rooms/10/rating
  * Node Name: `http://localhost:8080/study-rooms/10/rating ()({stars,comment})`
  * Method: `POST`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/subject-editions/10/assignments
  * Node Name: `http://localhost:8080/subject-editions/10/assignments ()({name,type,date,weight,grouping:{minSize,optimalSize,maxSize,sameClass,separations:[{firstStudent,secondStudent}]}})`
  * Method: `POST`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/subject-editions/10/assignments/10/groups%3FreplacePublished=false
  * Node Name: `http://localhost:8080/subject-editions/10/assignments/10/groups (replacePublished)`
  * Method: `POST`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/subject-editions/10/assignments/10/groups/import%3FreplacePublished=false
  * Node Name: `http://localhost:8080/subject-editions/10/assignments/10/groups/import (replacePublished)(multipart:file)`
  * Method: `POST`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/subject-editions/10/assignments/10/groups/publish
  * Node Name: `http://localhost:8080/subject-editions/10/assignments/10/groups/publish`
  * Method: `POST`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/subject-editions/10/assignments/10/sessions
  * Node Name: `http://localhost:8080/subject-editions/10/assignments/10/sessions ()({date,start,end,roomIds:[{}],classSections:[],groupIds:[{}],studentNumbers:[{}]})`
  * Method: `POST`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/subject-editions/10/assignments/10/sessions/check
  * Node Name: `http://localhost:8080/subject-editions/10/assignments/10/sessions/check ()({date,start,end,roomIds:[{}],classSections:[],groupIds:[{}],studentNumbers:[{}]})`
  * Method: `POST`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/subject-editions/10/assignments/10/sessions/presentations
  * Node Name: `http://localhost:8080/subject-editions/10/assignments/10/sessions/presentations ()({roomId,slots:[{groupId,date,start,end}]})`
  * Method: `POST`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/subject-editions/10/assignments/10/sessions/presentations/plan
  * Node Name: `http://localhost:8080/subject-editions/10/assignments/10/sessions/presentations/plan ()({periods:[{date,start,end}],roomId,minutes})`
  * Method: `POST`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/subject-editions/10/enrolments
  * Node Name: `http://localhost:8080/subject-editions/10/enrolments ()({classSection,studentNumbers:[{}]})`
  * Method: `POST`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/subject-editions/10/enrolments/import%3FclassSection=classSection
  * Node Name: `http://localhost:8080/subject-editions/10/enrolments/import (classSection)(multipart:file)`
  * Method: `POST`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/subjects/
  * Node Name: `http://localhost:8080/subjects/ ()({code,name,ects,categoryId,degrees:[{degreeId,curricularYear,semester}],edition:{academicYear,teacherNumbers:[{}],classSections:[]},weeklySessions:[{minutes,roomType}]})`
  * Method: `POST`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/subjects/10/editions
  * Node Name: `http://localhost:8080/subjects/10/editions ()({academicYear,teacherNumbers:[{}],classSections:[]})`
  * Method: `POST`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/support/tickets/
  * Node Name: `http://localhost:8080/support/tickets/ ()({email,category,subject,description})`
  * Method: `POST`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/support/tickets/token/replies
  * Node Name: `http://localhost:8080/support/tickets/token/replies ()({text})`
  * Method: `POST`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/teachers/me/unavailability/check
  * Node Name: `http://localhost:8080/teachers/me/unavailability/check ()({slots:[{day,start}]})`
  * Method: `POST`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/tickets/
  * Node Name: `http://localhost:8080/tickets/ ()({category,subject,description})`
  * Method: `POST`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/tickets/10/replies
  * Node Name: `http://localhost:8080/tickets/10/replies ()({text})`
  * Method: `POST`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/tutor-applications/
  * Node Name: `http://localhost:8080/tutor-applications/ ()({subjectId,motivation})`
  * Method: `POST`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/tutor-applications/10/approve
  * Node Name: `http://localhost:8080/tutor-applications/10/approve`
  * Method: `POST`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/tutor-applications/10/reject
  * Node Name: `http://localhost:8080/tutor-applications/10/reject ()({reason})`
  * Method: `POST`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/users/
  * Node Name: `http://localhost:8080/users/ ()({type,name,personalEmail,username})`
  * Method: `POST`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/users/forgot-password
  * Node Name: `http://localhost:8080/users/forgot-password ()({email})`
  * Method: `POST`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/users/login
  * Node Name: `http://localhost:8080/users/login ()({email,password})`
  * Method: `POST`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/users/reset-password
  * Node Name: `http://localhost:8080/users/reset-password ()({email,code,newPassword})`
  * Method: `POST`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/academic-years/10/semesters
  * Node Name: `http://localhost:8080/academic-years/10/semesters ()({semester1Start,semester1End,semester2Start,semester2End})`
  * Method: `PUT`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/blocks/10
  * Node Name: `http://localhost:8080/blocks/10`
  * Method: `PUT`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/categories/10
  * Node Name: `http://localhost:8080/categories/10 ()({name})`
  * Method: `PUT`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/chats/10/messages/10
  * Node Name: `http://localhost:8080/chats/10/messages/10 ()({text})`
  * Method: `PUT`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/chats/10/messages/10/reaction
  * Node Name: `http://localhost:8080/chats/10/messages/10/reaction ()({emoji})`
  * Method: `PUT`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/chats/10/name
  * Node Name: `http://localhost:8080/chats/10/name ()({name})`
  * Method: `PUT`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/chats/10/notification-level
  * Node Name: `http://localhost:8080/chats/10/notification-level ()({level})`
  * Method: `PUT`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/chats/10/picture
  * Node Name: `http://localhost:8080/chats/10/picture ()({picture})`
  * Method: `PUT`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/chats/10/read
  * Node Name: `http://localhost:8080/chats/10/read`
  * Method: `PUT`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/degrees/10
  * Node Name: `http://localhost:8080/degrees/10 ()({name})`
  * Method: `PUT`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/helpdesk/tickets/10/resolve
  * Node Name: `http://localhost:8080/helpdesk/tickets/10/resolve`
  * Method: `PUT`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/notifications/10/read
  * Node Name: `http://localhost:8080/notifications/10/read`
  * Method: `PUT`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/notifications/read
  * Node Name: `http://localhost:8080/notifications/read`
  * Method: `PUT`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/rooms/10/activate
  * Node Name: `http://localhost:8080/rooms/10/activate`
  * Method: `PUT`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/rooms/10/deactivate
  * Node Name: `http://localhost:8080/rooms/10/deactivate`
  * Method: `PUT`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/students/10
  * Node Name: `http://localhost:8080/students/10 ()({name,personalEmail,degreeId,curricularYear})`
  * Method: `PUT`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/students/10/statute
  * Node Name: `http://localhost:8080/students/10/statute ()({type,endDate})`
  * Method: `PUT`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/students/me/items/10/worn
  * Node Name: `http://localhost:8080/students/me/items/10/worn`
  * Method: `PUT`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/students/me/profile
  * Node Name: `http://localhost:8080/students/me/profile ()({banner,pfp,aboutMe,skills:[],interests:[],languages:[]})`
  * Method: `PUT`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/students/me/profile/links
  * Node Name: `http://localhost:8080/students/me/profile/links ()({links:{John Doe}})`
  * Method: `PUT`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/study-rooms/10
  * Node Name: `http://localhost:8080/study-rooms/10 ()({startsAt,endsAt,description,capacity,link})`
  * Method: `PUT`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/subject-editions/10/assignments/10
  * Node Name: `http://localhost:8080/subject-editions/10/assignments/10 ()({name,type,date,weight,grouping:{minSize,optimalSize,maxSize,sameClass,separations:[{firstStudent,secondStudent}]}})`
  * Method: `PUT`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/subject-editions/10/assignments/10/grades/10
  * Node Name: `http://localhost:8080/subject-editions/10/assignments/10/grades/10 ()({value})`
  * Method: `PUT`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/subject-editions/10/assignments/10/groups/draft
  * Node Name: `http://localhost:8080/subject-editions/10/assignments/10/groups/draft ()({groups:[{id,members:[{}]}]})`
  * Method: `PUT`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/subject-editions/10/assignments/10/groups/published
  * Node Name: `http://localhost:8080/subject-editions/10/assignments/10/groups/published ()({groups:[{id,members:[{}]}]})`
  * Method: `PUT`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/subject-editions/10/assignments/10/sessions/10
  * Node Name: `http://localhost:8080/subject-editions/10/assignments/10/sessions/10 ()({date,start,end,roomId,studentNumbers:[{}]})`
  * Method: `PUT`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/subject-editions/10/assignments/10/sessions/students/10
  * Node Name: `http://localhost:8080/subject-editions/10/assignments/10/sessions/students/10 ()({sessionId})`
  * Method: `PUT`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/subject-editions/10/attendance
  * Node Name: `http://localhost:8080/subject-editions/10/attendance ()({classSection,startsAt,absences:[{studentNumber,justified}]})`
  * Method: `PUT`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/subject-editions/10/class-sections/classSection/teacher
  * Node Name: `http://localhost:8080/subject-editions/10/class-sections/classSection/teacher ()({teacherNumber})`
  * Method: `PUT`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/subject-editions/10/enrolments/10/class-section
  * Node Name: `http://localhost:8080/subject-editions/10/enrolments/10/class-section ()({classSection})`
  * Method: `PUT`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/subjects/10
  * Node Name: `http://localhost:8080/subjects/10 ()({name,ects,teacherNumbers:[{}],weeklySessions:[{minutes,roomType}]})`
  * Method: `PUT`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/teachers/me/unavailability
  * Node Name: `http://localhost:8080/teachers/me/unavailability ()({slots:[{day,start}]})`
  * Method: `PUT`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/users/10/block
  * Node Name: `http://localhost:8080/users/10/block ()({reason})`
  * Method: `PUT`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/users/10/unblock
  * Node Name: `http://localhost:8080/users/10/unblock`
  * Method: `PUT`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/users/change-password
  * Node Name: `http://localhost:8080/users/change-password ()({currentPassword,newPassword})`
  * Method: `PUT`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/users/me/home
  * Node Name: `http://localhost:8080/users/me/home ()({cards:[{card,visible}]})`
  * Method: `PUT`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/users/me/preferences/chat-level
  * Node Name: `http://localhost:8080/users/me/preferences/chat-level ()({level})`
  * Method: `PUT`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/users/me/preferences/notifications/GRADES
  * Node Name: `http://localhost:8080/users/me/preferences/notifications/GRADES ()({on})`
  * Method: `PUT`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`
* URL: http://localhost:8080/users/me/preferences/study-room-suggestions
  * Node Name: `http://localhost:8080/users/me/preferences/study-room-suggestions ()({on})`
  * Method: `PUT`
  * Parameter: `XSRF-TOKEN`
  * Attack: ``
  * Evidence: `XSRF-TOKEN`
  * Other Info: `cookie:XSRF-TOKEN`


Instances: 201

### Solution

This is an informational alert rather than a vulnerability and so there is nothing to fix.

### Reference


* [ https://www.zaproxy.org/docs/desktop/addons/authentication-helper/session-mgmt-id/ ](https://www.zaproxy.org/docs/desktop/addons/authentication-helper/session-mgmt-id/)



#### Source ID: 3

### [ Trace.axd Information Leak ](https://www.zaproxy.org/docs/alerts/40029/)



##### Informational (Low)

### Description

The ASP.NET Trace Viewer (trace.axd) was found to be available. This component can leak a significant amount of valuable information.

* URL: http://localhost:8080/academic-years/10/days-off/trace.axd
  * Node Name: `http://localhost:8080/academic-years/10/days-off/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/academic-years/10/semesters/10/schedule/generations/trace.axd
  * Node Name: `http://localhost:8080/academic-years/10/semesters/10/schedule/generations/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/academic-years/10/semesters/10/schedule/move-requests/10/trace.axd
  * Node Name: `http://localhost:8080/academic-years/10/semesters/10/schedule/move-requests/10/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/academic-years/10/semesters/10/schedule/move-requests/trace.axd
  * Node Name: `http://localhost:8080/academic-years/10/semesters/10/schedule/move-requests/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/academic-years/10/semesters/10/schedule/trace.axd
  * Node Name: `http://localhost:8080/academic-years/10/semesters/10/schedule/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/academic-years/10/semesters/10/trace.axd
  * Node Name: `http://localhost:8080/academic-years/10/semesters/10/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/academic-years/10/semesters/trace.axd
  * Node Name: `http://localhost:8080/academic-years/10/semesters/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/academic-years/10/trace.axd
  * Node Name: `http://localhost:8080/academic-years/10/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/academic-years/trace.axd
  * Node Name: `http://localhost:8080/academic-years/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/achievements/trace.axd
  * Node Name: `http://localhost:8080/achievements/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/blocks/trace.axd
  * Node Name: `http://localhost:8080/blocks/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/calendar/feed/trace.axd
  * Node Name: `http://localhost:8080/calendar/feed/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/calendar/trace.axd
  * Node Name: `http://localhost:8080/calendar/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/categories/trace.axd
  * Node Name: `http://localhost:8080/categories/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/chats/10/members/trace.axd
  * Node Name: `http://localhost:8080/chats/10/members/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/chats/10/messages/10/attachments/trace.axd
  * Node Name: `http://localhost:8080/chats/10/messages/10/attachments/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/chats/10/messages/10/trace.axd
  * Node Name: `http://localhost:8080/chats/10/messages/10/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/chats/10/messages/trace.axd
  * Node Name: `http://localhost:8080/chats/10/messages/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/chats/10/trace.axd
  * Node Name: `http://localhost:8080/chats/10/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/chats/direct/10/trace.axd
  * Node Name: `http://localhost:8080/chats/direct/10/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/chats/direct/trace.axd
  * Node Name: `http://localhost:8080/chats/direct/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/chats/trace.axd
  * Node Name: `http://localhost:8080/chats/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/degrees/trace.axd
  * Node Name: `http://localhost:8080/degrees/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/groups/trace.axd
  * Node Name: `http://localhost:8080/groups/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/helpdesk/tickets/10/trace.axd
  * Node Name: `http://localhost:8080/helpdesk/tickets/10/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/helpdesk/tickets/trace.axd
  * Node Name: `http://localhost:8080/helpdesk/tickets/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/helpdesk/trace.axd
  * Node Name: `http://localhost:8080/helpdesk/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/notes/trace.axd
  * Node Name: `http://localhost:8080/notes/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/notifications/10/trace.axd
  * Node Name: `http://localhost:8080/notifications/10/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/notifications/trace.axd
  * Node Name: `http://localhost:8080/notifications/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/ratings/trace.axd
  * Node Name: `http://localhost:8080/ratings/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/rooms/10/trace.axd
  * Node Name: `http://localhost:8080/rooms/10/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/rooms/trace.axd
  * Node Name: `http://localhost:8080/rooms/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/store/10/trace.axd
  * Node Name: `http://localhost:8080/store/10/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/store/trace.axd
  * Node Name: `http://localhost:8080/store/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/students/10/trace.axd
  * Node Name: `http://localhost:8080/students/10/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/students/import/trace.axd
  * Node Name: `http://localhost:8080/students/import/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/students/me/items/10/trace.axd
  * Node Name: `http://localhost:8080/students/me/items/10/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/students/me/items/trace.axd
  * Node Name: `http://localhost:8080/students/me/items/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/students/me/profile/trace.axd
  * Node Name: `http://localhost:8080/students/me/profile/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/students/me/subjects/10/trace.axd
  * Node Name: `http://localhost:8080/students/me/subjects/10/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/students/me/subjects/trace.axd
  * Node Name: `http://localhost:8080/students/me/subjects/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/students/me/trace.axd
  * Node Name: `http://localhost:8080/students/me/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/students/trace.axd
  * Node Name: `http://localhost:8080/students/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/study-rooms/10/trace.axd
  * Node Name: `http://localhost:8080/study-rooms/10/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/study-rooms/trace.axd
  * Node Name: `http://localhost:8080/study-rooms/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/subject-editions/10/assignments/10/grades/trace.axd
  * Node Name: `http://localhost:8080/subject-editions/10/assignments/10/grades/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/subject-editions/10/assignments/10/groups/trace.axd
  * Node Name: `http://localhost:8080/subject-editions/10/assignments/10/groups/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/subject-editions/10/assignments/10/sessions/presentations/trace.axd
  * Node Name: `http://localhost:8080/subject-editions/10/assignments/10/sessions/presentations/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/subject-editions/10/assignments/10/sessions/students/trace.axd
  * Node Name: `http://localhost:8080/subject-editions/10/assignments/10/sessions/students/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/subject-editions/10/assignments/10/sessions/trace.axd
  * Node Name: `http://localhost:8080/subject-editions/10/assignments/10/sessions/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/subject-editions/10/assignments/10/trace.axd
  * Node Name: `http://localhost:8080/subject-editions/10/assignments/10/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/subject-editions/10/assignments/trace.axd
  * Node Name: `http://localhost:8080/subject-editions/10/assignments/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/subject-editions/10/attendance/trace.axd
  * Node Name: `http://localhost:8080/subject-editions/10/attendance/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/subject-editions/10/class-sections/classSection/trace.axd
  * Node Name: `http://localhost:8080/subject-editions/10/class-sections/classSection/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/subject-editions/10/class-sections/trace.axd
  * Node Name: `http://localhost:8080/subject-editions/10/class-sections/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/subject-editions/10/enrolments/10/trace.axd
  * Node Name: `http://localhost:8080/subject-editions/10/enrolments/10/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/subject-editions/10/enrolments/trace.axd
  * Node Name: `http://localhost:8080/subject-editions/10/enrolments/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/subject-editions/10/trace.axd
  * Node Name: `http://localhost:8080/subject-editions/10/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/subject-editions/enrolments/import/trace.axd
  * Node Name: `http://localhost:8080/subject-editions/enrolments/import/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/subject-editions/enrolments/trace.axd
  * Node Name: `http://localhost:8080/subject-editions/enrolments/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/subject-editions/groups/import/trace.axd
  * Node Name: `http://localhost:8080/subject-editions/groups/import/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/subject-editions/groups/trace.axd
  * Node Name: `http://localhost:8080/subject-editions/groups/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/subject-editions/trace.axd
  * Node Name: `http://localhost:8080/subject-editions/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/subjects/10/editions/trace.axd
  * Node Name: `http://localhost:8080/subjects/10/editions/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/subjects/10/trace.axd
  * Node Name: `http://localhost:8080/subjects/10/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/subjects/trace.axd
  * Node Name: `http://localhost:8080/subjects/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/support/tickets/token/trace.axd
  * Node Name: `http://localhost:8080/support/tickets/token/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/support/trace.axd
  * Node Name: `http://localhost:8080/support/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/teachers/me/trace.axd
  * Node Name: `http://localhost:8080/teachers/me/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/teachers/me/unavailability/trace.axd
  * Node Name: `http://localhost:8080/teachers/me/unavailability/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/teachers/trace.axd
  * Node Name: `http://localhost:8080/teachers/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/tickets/10/trace.axd
  * Node Name: `http://localhost:8080/tickets/10/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/tickets/trace.axd
  * Node Name: `http://localhost:8080/tickets/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/timetables/rooms/trace.axd
  * Node Name: `http://localhost:8080/timetables/rooms/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/timetables/subject-editions/10/class-sections/trace.axd
  * Node Name: `http://localhost:8080/timetables/subject-editions/10/class-sections/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/timetables/subject-editions/10/trace.axd
  * Node Name: `http://localhost:8080/timetables/subject-editions/10/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/timetables/subject-editions/trace.axd
  * Node Name: `http://localhost:8080/timetables/subject-editions/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/timetables/teachers/trace.axd
  * Node Name: `http://localhost:8080/timetables/teachers/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/timetables/trace.axd
  * Node Name: `http://localhost:8080/timetables/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/trace.axd
  * Node Name: `http://localhost:8080/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/tutor-applications/10/trace.axd
  * Node Name: `http://localhost:8080/tutor-applications/10/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/tutor-applications/trace.axd
  * Node Name: `http://localhost:8080/tutor-applications/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/tutors/me/trace.axd
  * Node Name: `http://localhost:8080/tutors/me/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/tutors/trace.axd
  * Node Name: `http://localhost:8080/tutors/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/users/10/trace.axd
  * Node Name: `http://localhost:8080/users/10/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/users/me/preferences/notifications/trace.axd
  * Node Name: `http://localhost:8080/users/me/preferences/notifications/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/users/me/preferences/trace.axd
  * Node Name: `http://localhost:8080/users/me/preferences/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/users/me/trace.axd
  * Node Name: `http://localhost:8080/users/me/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/users/trace.axd
  * Node Name: `http://localhost:8080/users/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`
* URL: http://localhost:8080/v3/trace.axd
  * Node Name: `http://localhost:8080/v3/trace.axd`
  * Method: `GET`
  * Parameter: ``
  * Attack: ``
  * Evidence: `HTTP/1.1 401`
  * Other Info: `Based on response status code Trace Viewer may be protected by an authentication or authorization mechanism.`


Instances: 91

### Solution

Consider whether or not Trace Viewer is actually required in production, if it isn't then disable it. If it is then ensure access to it requires authentication and authorization.

### Reference


* [ https://learn.microsoft.com/en-us/previous-versions/bb386420(v=vs.140) ](https://learn.microsoft.com/en-us/previous-versions/bb386420(v=vs.140))
* [ https://learn.microsoft.com/en-us/previous-versions/wwh16c6c(v=vs.140) ](https://learn.microsoft.com/en-us/previous-versions/wwh16c6c(v=vs.140))


#### CWE Id: [ 215 ](https://cwe.mitre.org/data/definitions/215.html)


#### WASC Id: 13

#### Source ID: 1


