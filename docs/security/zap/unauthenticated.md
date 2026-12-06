# StudyMatch - ZAP scan without a login

ZAP by [Checkmarx](https://checkmarx.com/).


## Summary of Alerts

| Risk Level | Number of Alerts |
| --- | --- |
| High | 0 |
| Medium | 0 |
| Low | 2 |
| Informational | 2 |




## Insights

| Level | Reason | Site | Description | Statistic |
| --- | --- | --- | --- | --- |
| Medium | Exceeded High | http://localhost:8080 | Percentage of responses with status code 4xx | 99 % |
| Low | Warning |  | ZAP warnings logged - see the zap.log file for details | 32    |
| Info | Informational | http://localhost:8080 | Percentage of endpoints with content type application/json | 99 % |
| Info | Informational | http://localhost:8080 | Percentage of endpoints with method DELETE | 6 % |
| Info | Informational | http://localhost:8080 | Percentage of endpoints with method GET | 47 % |
| Info | Informational | http://localhost:8080 | Percentage of endpoints with method POST | 26 % |
| Info | Informational | http://localhost:8080 | Percentage of endpoints with method PUT | 19 % |
| Info | Informational | http://localhost:8080 | Count of total endpoints | 200    |







## Alerts

| Name | Risk Level | Number of Instances |
| --- | --- | --- |
| Cookie No HttpOnly Flag | Low | Systemic |
| Cookie without SameSite Attribute | Low | Systemic |
| Authentication Request Identified | Informational | 2 |
| Session Management Response Identified | Informational | 201 |




## Alert Detail



### [ Cookie No HttpOnly Flag ](https://www.zaproxy.org/docs/alerts/10010/)



##### Low (Medium)

### Description

A cookie has been set without the HttpOnly flag, which means that the cookie can be accessed by JavaScript. If a malicious script can be run on this page then the cookie will be accessible and can be transmitted to another site. If this is a session cookie then session hijacking may be possible.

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
* URL: http://localhost:8080/users/me/preferences/study-room-suggestions
  * Node Name: `http://localhost:8080/users/me/preferences/study-room-suggestions ()({on})`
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
* URL: http://localhost:8080/users/me/preferences/study-room-suggestions
  * Node Name: `http://localhost:8080/users/me/preferences/study-room-suggestions ()({on})`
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

### [ Authentication Request Identified ](https://www.zaproxy.org/docs/alerts/10111/)



##### Informational (Low)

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


