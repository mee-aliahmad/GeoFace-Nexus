"""Shared Pydantic base.

Doc §5.5: the database stays snake_case and the API adapts to the camelCase the
fixed frontend already expects. That translation lives here and in per-domain
schemas — never as a table rename.

`to_camel` covers the mechanical cases (employee_code -> employeeCode). The
irregular ones in §5.5 need an explicit Field(alias=...) because they are not
mechanical:

    phone_no      -> phone      (not phoneNo)
    site_name     -> name       (not siteName)
    shift_date    -> date
    shift_status  -> status
    joining_date  -> joinDate   (not joiningDate)
    <table>_id    -> id
"""

from pydantic import BaseModel, ConfigDict
from pydantic.alias_generators import to_camel


class APIModel(BaseModel):
    """Response/request base: serialises by alias, accepts either spelling."""

    model_config = ConfigDict(
        alias_generator=to_camel,
        populate_by_name=True,
        from_attributes=True,
        # Emit aliases by default so routes don't each have to remember
        # response_model_by_alias.
        ser_json_by_alias=True,
    )
