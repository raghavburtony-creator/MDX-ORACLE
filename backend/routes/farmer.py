"""POST /api/farmer/session: the phone's random key in, a FARMER token out (A8, A12).

No accounts: whoever holds the key is that farmer. The key is not stored and not logged.
"""

from fastapi import APIRouter, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.routing import APIRoute
from pydantic import BaseModel, Field

from backend import auth


class NoEchoRoute(APIRoute):
    """A 422 that never repeats what was sent: FastAPI's own reply includes the input (A12)."""

    def get_route_handler(self):
        handler = super().get_route_handler()

        async def handle(request):
            try:
                return await handler(request)
            except RequestValidationError:
                return JSONResponse(
                    {"detail": "Send JSON with \"key\": 32 characters, 0-9 and a-f."}, 422)

        return handle


router = APIRouter(route_class=NoEchoRoute)


class SessionRequest(BaseModel):
    # ASSUMPTION: the phone's 128-bit random key is sent as 32 lower-case hex characters. One
    # spelling only, so one key always gives one owner id.
    key: str = Field(pattern=r"^[0-9a-f]{32}$")


# The key goes in the body only: a URL would end up in the server's access log.
@router.post("/api/farmer/session")
def farmer_session(request: SessionRequest, response: Response):
    response.headers["Cache-Control"] = "no-store"  # the reply holds a token: don't keep it
    return {"token": auth.make_token(auth.owner_id(request.key), "FARMER"),
            "expires_in": auth.LIFETIME_SECONDS}
